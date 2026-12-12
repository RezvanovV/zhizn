"""Publish a small, owner-only snapshot of the active or last job."""

import os
import shutil
import subprocess
import sys
from threading import Event, Lock, Thread
from time import monotonic


class Metrics:
    def __init__(self, dependency_dir):
        sys.path.append(str(dependency_dir))
        try:
            import psutil
        except ImportError:
            psutil = None
        self.psutil = psutil
        self.nvidia = shutil.which("nvidia-smi")
        self.processes = {}

    def sample(self):
        data = {"cpu": None, "ram_mib": None, "gpu": None, "vram_mib": None}
        psutil = self.psutil
        if psutil is not None:
            root = psutil.Process()
            current = {}
            cpu = ram = 0
            for entry in [root, *root.children(recursive=True)]:
                try:
                    process = self.processes.get(entry.pid, entry)
                    cpu += process.cpu_percent()
                    ram += process.memory_info().rss
                    current[entry.pid] = process
                except psutil.Error:
                    continue
            self.processes = current
            data["cpu"] = round(min(100, cpu / (os.cpu_count() or 1)), 1)
            data["ram_mib"] = round(ram / 1024**2)
        if self.nvidia:
            try:
                output = subprocess.check_output([
                    self.nvidia, "--query-gpu=utilization.gpu,memory.used",
                    "--format=csv,noheader,nounits",
                ], timeout=2, text=True, stderr=subprocess.DEVNULL,
                    creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
                data["gpu"], data["vram_mib"] = map(int, output.splitlines()[0].split(","))
            except (OSError, ValueError, IndexError, subprocess.SubprocessError):
                pass
        return data


class Monitor:
    def __init__(self, session, dependency_dir):
        self.session = session
        self.metrics = Metrics(dependency_dir)
        self.data = {"status": "idle", "source_id": None, "title": None, "stages": [], "samples": []}
        self.lock = Lock()
        self.wake = Event()
        self.thread = Thread(target=self.publish, daemon=True)
        self.closing = False
        self.stage_started = None
        self.sample_time = 0

    def __enter__(self):
        self.thread.start()
        return self

    def __exit__(self, *exc):
        self.closing = True
        self.wake.set()
        self.thread.join(timeout=6)

    def begin(self, source_id):
        with self.lock:
            self.data = {
                "status": "working", "source_id": source_id, "title": None,
                "stages": [], "samples": [],
            }
            self.sample_time = 0
        self.stage("download")

    def stage(self, name, title=None):
        with self.lock:
            self.complete_stage("done")
            self.stage_started = monotonic()
            self.data["stages"].append({"name": name, "status": "working", "seconds": 0})
            if title:
                self.data["title"] = title[:300]
        self.wake.set()

    def end(self, error=None):
        with self.lock:
            self.complete_stage("error" if error else "done")
            self.data["status"] = "error" if error else "done"
            self.data["error"] = error
        self.wake.set()

    def complete_stage(self, status):
        if self.stage_started is not None:
            self.data["stages"][-1].update(
                status=status, seconds=round(monotonic() - self.stage_started, 1),
            )
            self.stage_started = None

    def snapshot(self):
        with self.lock:
            source_id = self.data["source_id"]
            status = self.data["status"]
        now = monotonic()
        sample = self.metrics.sample() if status == "working" and now - self.sample_time >= 2.7 else None
        with self.lock:
            if sample and self.data["source_id"] == source_id:
                self.sample_time = now
                self.data["samples"] = [*self.data["samples"][-19:], sample]
            stages = [step.copy() for step in self.data["stages"]]
            if self.stage_started is not None:
                stages[-1]["seconds"] = round(monotonic() - self.stage_started, 1)
            return dict(self.data, stages=stages)

    def publish(self):
        failed = False
        try:
            previous = self.session.table("processing_monitor", query={"select": "snapshot", "limit": 1})
            with self.lock:
                if previous and self.data["status"] == "idle":
                    saved = previous[0]["snapshot"]
                    if saved.get("status") in {"done", "error"}:
                        self.data = saved
        except Exception as error:
            print(f"Монитор: {error}", flush=True)
            failed = True
        while True:
            self.wake.clear()
            snapshot = self.snapshot()
            try:
                self.session.table("processing_monitor", method="POST",
                                   query={"on_conflict": "owner_id"},
                                   data={"snapshot": snapshot},
                                   prefer="resolution=merge-duplicates,return=minimal")
                failed = False
            except Exception as error:
                if not failed:
                    print(f"Монитор: {error}", flush=True)
                failed = True
            if self.closing:
                return
            self.wake.wait(timeout=3 if snapshot["status"] == "working" else 30)
