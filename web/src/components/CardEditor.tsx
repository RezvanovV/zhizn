import { useEffect, useState, type FormEvent } from 'react';
import BottomSheet from './BottomSheet';
import { api } from '../lib/api';
import { typeLabel } from '../lib/format';
import type { CardContent, CardType, CardWithSource, Ingredient } from '../lib/types';
import { useLoad } from '../lib/useLoad';

const cardTypes = Object.keys(typeLabel) as CardType[];
type Editable = Pick<CardWithSource, 'title' | 'type' | 'content'>;

export default function CardEditor({ card, onClose, onSaved }: {
  card: CardWithSource;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [form, setForm] = useState<Editable>({ title: card.title, type: card.type, content: card.content });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [applied, setApplied] = useState(false);
  const { data: job, error: jobError, reload } = useLoad(
    () => card.source_id ? api.recipeJob(card.id) : Promise.resolve(null), [card.id],
  );
  const running = job?.status === 'processing' || job?.status === 'pending';

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(reload, 4_000);
    return () => window.clearInterval(timer);
  }, [running, reload]);

  function updateContent(patch: Partial<CardContent>) {
    setForm(previous => ({ ...previous, content: { ...previous.content, ...patch } }));
  }

  async function generate() {
    setBusy(true);
    setMessage('');
    setApplied(false);
    try {
      await api.requestRecipe(card.id);
      reload();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : String(error));
    } finally {
      setBusy(false);
    }
  }

  async function save(event: FormEvent, dismiss: () => void) {
    event.preventDefault();
    setBusy(true);
    setMessage('');
    try {
      const { content, type, title } = form;
      const cleaned = type === 'recipe' ? {
        ...content, ingredients: (content.ingredients ?? []).filter(item => item.product.trim()).map(item => ({
          product: item.product.trim(), amount: String(item.amount ?? '').trim() || null, unit: item.unit?.trim() || null,
        })), steps: (content.steps ?? []).map(line => line.trim()).filter(Boolean),
        temperature: content.temperature?.trim() || undefined,
      } : content;
      await api.updateCard(card.id, { type, title: title.trim(), content: cleaned });
      if (applied && type === 'recipe') await api.dismissRecipe(card.id).catch(() => undefined);
      onSaved();
      dismiss();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : String(error));
    } finally {
      setBusy(false);
    }
  }

  const ingredients = form.content.ingredients ?? [];
  function editIngredient(index: number, patch: Partial<Ingredient>) {
    updateContent({ ingredients: ingredients.map((item, i) => i === index ? { ...item, ...patch } : item) });
  }

  return (
    <BottomSheet title="Изменить карточку" onDismiss={onClose} dismissLabel="Отмена">
      {dismiss => (
        <form className="account-form recipe-editor" onSubmit={event => void save(event, dismiss)}>
          <label>Название<input className="input" required maxLength={300} value={form.title}
            onChange={event => setForm({ ...form, title: event.target.value })} /></label>
          <label>Тип<select className="input" value={form.type}
            onChange={event => setForm({ ...form, type: event.target.value as CardType })}>
            {cardTypes.map(value => <option key={value} value={value}>{typeLabel[value]}</option>)}
          </select></label>
          {form.type === 'recipe' && (
            <>
              {card.source_id && <div className="recipe-editor-generation">
                {job?.status === 'done' && job.result && !applied
                  ? <button className="btn secondary" type="button" onClick={() => {
                      const result = job.result!;
                      setForm({ ...form, title: result.title, content: { ...form.content, ...result.content } });
                      setApplied(true);
                    }}>Подставить рецепт</button>
                  : !applied && <button className="btn secondary" type="button" disabled={busy || running || job === undefined}
                      onClick={() => void generate()}>{running ? 'Qwen собирает рецепт…' : 'Собрать из видео'}</button>}
                {job?.error && !running && <span className="error-text" role="status">{job.error}</span>}
                {jobError && <span className="error-text" role="status">{jobError}</span>}
              </div>}
              <div className="recipe-editor-facts">
                <label>Минуты<input className="input" type="number" inputMode="numeric" min={1} value={form.content.time_min ?? ''}
                  onChange={event => updateContent({ time_min: Number(event.target.value) || undefined })} /></label>
                <label>Порции<input className="input" type="number" inputMode="numeric" min={1} value={form.content.servings ?? ''}
                  onChange={event => updateContent({ servings: Number(event.target.value) || undefined })} /></label>
                <label>Температура<input className="input" maxLength={40} value={form.content.temperature ?? ''}
                  onChange={event => updateContent({ temperature: event.target.value })} /></label>
              </div>
              <fieldset className="recipe-ingredients">
                <legend>Ингредиенты</legend>
                {ingredients.map((item, index) => (
                  <div className="recipe-ingredient-row" key={index}>
                    <input className="input" placeholder="Продукт" aria-label={`Продукт ${index + 1}`}
                      value={item.product} onChange={event => editIngredient(index, { product: event.target.value })} />
                    <input className="input" placeholder="Кол-во" aria-label={`Количество ${index + 1}`}
                      value={item.amount ?? ''} onChange={event => editIngredient(index, { amount: event.target.value })} />
                    <input className="input" placeholder="Ед." aria-label={`Единицы ${index + 1}`}
                      value={item.unit ?? ''} onChange={event => editIngredient(index, { unit: event.target.value })} />
                    <button className="settings-close settings-danger" type="button" aria-label={`Убрать ингредиент ${index + 1}`}
                      onClick={() => updateContent({ ingredients: ingredients.filter((_, i) => i !== index) })}>×</button>
                  </div>
                ))}
                <button className="settings-close" type="button"
                  onClick={() => updateContent({ ingredients: [...ingredients, { product: '' }] })}>Добавить ингредиент</button>
              </fieldset>
              <label>Шаги<textarea className="input" rows={4} placeholder="Каждый шаг с новой строки"
                value={(form.content.steps ?? []).join('\n')}
                onChange={event => updateContent({ steps: event.target.value.split('\n') })} /></label>
            </>
          )}
          {message && <span className="error-text" role="alert">{message}</span>}
          <button type="submit" className="btn primary" disabled={busy || !form.title.trim()}>Сохранить</button>
        </form>
      )}
    </BottomSheet>
  );
}
