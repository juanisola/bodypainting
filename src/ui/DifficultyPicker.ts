import { MODE_IDS, MODES, type ModeId } from '../level/modes';
import { requireElement } from './dom';

/** lista de modos de dificultad: sale de la tabla, asi un modo nuevo aparece solo. */
export class DifficultyPicker {
  private readonly inputs: readonly HTMLInputElement[];

  constructor(onPick: (mode: ModeId) => void) {
    const list = requireElement('difficulty-modes');
    this.inputs = MODE_IDS.map((id) => {
      const input = document.createElement('input');
      input.type = 'radio';
      input.name = 'difficulty';
      input.value = id;
      input.addEventListener('change', () => onPick(id));
      const label = document.createElement('label');
      const text = document.createElement('span');
      const note = document.createElement('small');
      note.textContent = MODES[id].text;
      text.append(MODES[id].name, note);
      label.append(input, text);
      list.append(label);
      return input;
    });
  }

  show(mode: ModeId): void {
    for (const input of this.inputs) input.checked = input.value === mode;
  }
}
