import { fmtIngredient, mealLabel } from '../lib/format';
import type { CardContent } from '../lib/types';

export function hasRecipe(content: CardContent) {
  return Boolean(content.ingredients?.length || content.steps?.length);
}

export default function RecipeDetails({ content }: { content: CardContent }) {
  const facts = [
    content.time_min ? `${content.time_min} мин` : '',
    content.servings ? `${content.servings} порц.` : '',
    content.temperature,
    content.meal ? mealLabel[content.meal] : '',
  ].filter(Boolean);

  return (
    <div className="recipe-details">
      {facts.length > 0 && <span className="sub">{facts.join(' · ')}</span>}
      {!!content.ingredients?.length && <section>
        <h2 className="section-title">Ингредиенты</h2>
        <ul className="bullets">{content.ingredients.map((item, index) => <li key={index}>{fmtIngredient(item)}</li>)}</ul>
      </section>}
      {!!content.steps?.length && <section>
        <h2 className="section-title">Как готовить</h2>
        <ol className="steps">{content.steps.map((item, index) => <li key={index}>{item}</li>)}</ol>
      </section>}
    </div>
  );
}
