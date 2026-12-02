/**
 * @copyright Martin Procházka (c) 2026
 * @license   MIT License
 *
 * Dependency-free masking for jquery-mask-plugin-style data-mask attributes.
 */
class InputMaskExtention
{
	static #SELECTOR = 'input[data-mask],textarea[data-mask]';

	#fields = new WeakMap;

	initialize(naja) {
		naja.snippetHandler.addEventListener('afterUpdate', (event) => this.#attach(event.detail.snippet));
		this.#attach(document);
	}

	#attach(snippet) {
		const elements = [...snippet.querySelectorAll(InputMaskExtention.#SELECTOR)];

		if (snippet.matches?.(InputMaskExtention.#SELECTOR)) {
			elements.unshift(snippet);
		}

		for (const element of elements) {
			const options = {};

			for (const [name, attribute] of Object.entries({
				reverse: 'maskReverse',
				clearIfNotMatch: 'maskClearifnotmatch',
				selectOnFocus: 'maskSelectonfocus',
			})) {
				if (attribute in element.dataset) {
					options[name] = element.dataset[attribute] === 'true';
				}
			}

			let state = this.#fields.get(element);

			if (state) {
				state.currentMask = element.dataset.mask;
				state.options = options;
				this.#attributes(element, state);
				this.#apply(element, state);

				continue;
			}

			state = {currentMask: element.dataset.mask, options, composing: false};
			this.#fields.set(element, state);
			element.dataset.maskAttached = '';
			this.#attributes(element, state);

			element.addEventListener('input', (event) => {
				if (!state.composing && !event.isComposing) this.#apply(element, state);
			});

			element.addEventListener('compositionstart', () => { state.composing = true; });
			element.addEventListener('compositionend', () => {
				state.composing = false;
				this.#apply(element, state);
			});

			element.addEventListener('focus', () => {
				if (state.options.selectOnFocus) element.select();
			});

			element.addEventListener('blur', () => {
				this.#apply(element, state);
				if (state.options.clearIfNotMatch && !this.#format(element.value, state).complete) {
					element.value = '';
				}
			});

			this.#apply(element, state);
		}
	}

	#attributes(element, state) {
		element.setAttribute('autocomplete', 'off');

		if (state.currentMask.includes('#')) {
			element.removeAttribute('maxlength');

		} else {
			element.setAttribute('maxlength', state.currentMask.length);
		}
	}

	#format(value, state) {
		const {currentMask: mask, options} = state;
		const translation = {
			'0': {pattern: /\d/},
			'9': {pattern: /\d/, optional: true},
			'#': {pattern: /\d/, recursive: true},
			'A': {pattern: /[a-zA-Z0-9]/},
			'S': {pattern: /[a-zA-Z]/},
		};
		const step = options.reverse ? -1 : 1;
		let cursor = options.reverse ? value.length - 1 : 0;
		let slot = options.reverse ? mask.length - 1 : 0;
		let repeat;
		const output = [];
		const required = new Set([...mask].flatMap((token, index) => {
			const rule = translation[token];
			return rule && !rule.optional && !rule.recursive ? [index] : [];
		}));
		const inMask = () => slot >= 0 && slot < mask.length;
		const inValue = () => cursor >= 0 && cursor < value.length;

		while (inMask() && inValue()) {
			const token = mask[slot];
			const rule = translation[token];
			const character = value[cursor];

			if (!rule) {
				output.push({character: token});
				if (character === token) cursor += step;
				slot += step;

			} else {
				if (rule.pattern.test(character)) {
					output.push({character, source: cursor});
					required.delete(slot);
					if (rule.recursive && repeat === undefined) repeat = slot;
					cursor += step;
					slot += step;

				} else if (rule.optional) {
					slot += step;

				} else {
					cursor += step;
				}
			}

			if (!inMask() && inValue() && repeat !== undefined) slot = repeat;
		}

		// A final literal (e.g. the percent sign) belongs to a filled mask.
		while (repeat === undefined && required.size === 0 && inMask() && !translation[mask[slot]] && output.length) {
			output.push({character: mask[slot]});
			slot += step;
		}

		if (options.reverse) {
			output.reverse();
		}

		return {
			value: output.map((item) => item.character).join(''),
			complete: required.size === 0,
			output,
		};
	}

	#apply(element, state) {
		const value = element.value;
		const start = element.selectionStart;
		const end = element.selectionEnd ?? start;
		const direction = element.selectionDirection;
		const result = this.#format(value, state);

		if (value !== result.value) {
			element.value = result.value;

			if (document.activeElement === element && typeof start === 'number' && typeof end === 'number') {
				const position = (caret) => {
					let target = 0;
					result.output.forEach((item, index) => {
						if (item.source !== undefined && item.source < caret) target = index + 1;
					});
					return target;
				};

				element.setSelectionRange(position(start), position(end), direction);
			}
		}
	}
}

// ? Auto register the extension in Naja.js
if (typeof naja !== 'undefined') {
	naja?.registerExtension(new InputMaskExtention);
}
