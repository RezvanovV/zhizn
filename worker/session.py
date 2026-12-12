"""Authenticate this PC as the owner, using the existing Supabase RLS policies."""

import ctypes
from ctypes import wintypes
import json
import os
from pathlib import Path
from threading import Lock
import time
from urllib.error import HTTPError
from urllib.parse import urlencode
from urllib.request import Request, urlopen


class Blob(ctypes.Structure):
    _fields_ = [("length", wintypes.DWORD), ("data", ctypes.c_void_p)]


def dpapi(data, *, decrypt=False):
    crypt = ctypes.WinDLL("crypt32", use_last_error=True)
    kernel = ctypes.WinDLL("kernel32", use_last_error=True)
    kernel.LocalFree.argtypes = [ctypes.c_void_p]
    kernel.LocalFree.restype = ctypes.c_void_p
    content = ctypes.create_string_buffer(data)
    source = Blob(len(data), ctypes.addressof(content))
    result = Blob()
    operation = crypt.CryptUnprotectData if decrypt else crypt.CryptProtectData
    operation.argtypes = [
        ctypes.POINTER(Blob), ctypes.c_void_p, ctypes.c_void_p, ctypes.c_void_p,
        ctypes.c_void_p, wintypes.DWORD, ctypes.POINTER(Blob),
    ]
    operation.restype = wintypes.BOOL
    if not operation(ctypes.byref(source), None, None, None, None, 1, ctypes.byref(result)):
        raise ctypes.WinError(ctypes.get_last_error())
    try:
        return ctypes.string_at(result.data, result.length)
    finally:
        kernel.LocalFree(result.data)


class Session:
    def __init__(self, config, file_path):
        self.config = config
        self.file_path = Path(file_path)
        self.token = None
        self.lock = Lock()

    def request(self, route, *, method="GET", query=None, data=None, headers=None):
        url = self.config["supabase_url"] + route
        if query:
            url += "?" + urlencode(query)
        request = Request(url, method=method, headers={
            "apikey": self.config["publishable_key"], "Content-Type": "application/json",
            **(headers or {}),
        }, data=None if data is None else json.dumps(data).encode())
        with urlopen(request, timeout=30) as response:
            body = response.read()
        return json.loads(body) if body else None

    def save(self, data):
        self.token = {
            "access_token": data["access_token"],
            "refresh_token": data["refresh_token"],
            "expires_at": data["expires_at"],
        }
        temporary = self.file_path.with_suffix(".tmp")
        temporary.write_bytes(dpapi(json.dumps(self.token).encode()))
        os.replace(temporary, self.file_path)

    def sign_in(self, email, password):
        self.save(self.request("/auth/v1/token", method="POST",
                  query={"grant_type": "password"}, data={"email": email, "password": password}))

    def access_token(self):
        with self.lock:
            if self.token is None:
                self.token = json.loads(dpapi(self.file_path.read_bytes(), decrypt=True))
            if self.token["expires_at"] < time.time() + 90:
                self.save(self.request("/auth/v1/token", method="POST",
                          query={"grant_type": "refresh_token"},
                          data={"refresh_token": self.token["refresh_token"]}))
            return self.token["access_token"]

    def table(self, name, *, method="GET", query=None, data=None, prefer=None):
        headers = {"Authorization": f"Bearer {self.access_token()}"}
        if prefer:
            headers["Prefer"] = prefer
        return self.request("/rest/v1/" + name, method=method, query=query, data=data, headers=headers)


def sign_in_window(session):
    import tkinter as tk
    from tkinter import messagebox, ttk

    window = tk.Tk()
    window.title("Жизнь — вход для обработчика")
    window.resizable(False, False)
    frame = ttk.Frame(window, padding=22)
    frame.grid()
    ttk.Label(frame, text="Войди с той же учётной записью, что и в веб-приложении.").grid(sticky="w")
    ttk.Label(frame, text="Почта").grid(sticky="w", pady=(14, 3))
    email = ttk.Entry(frame, width=48)
    email.grid(sticky="ew")
    ttk.Label(frame, text="Пароль").grid(sticky="w", pady=(10, 3))
    password = ttk.Entry(frame, width=48, show="•")
    password.grid(sticky="ew")

    def submit(_event=None):
        phrase = password.get()
        password.delete(0, tk.END)
        try:
            session.sign_in(email.get().strip(), phrase)
        except HTTPError as error:
            detail = "Проверь почту и пароль." if error.code == 400 else f"Supabase вернул ошибку {error.code}."
            messagebox.showerror("Вход не выполнен", detail, parent=window)
        except OSError:
            messagebox.showerror("Вход не выполнен", "Не удалось связаться с Supabase или сохранить сессию.", parent=window)
        else:
            window.destroy()

    ttk.Button(frame, text="Войти", command=submit).grid(sticky="e", pady=(16, 0))
    window.bind("<Return>", submit)
    email.focus_set()
    window.mainloop()
