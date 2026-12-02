/**
 * @copyright Martin Procházka (c) 2026
 * @license   MIT License
 *
 * Supports fixed digit masks (0) and the reverse-grouped amount mask (# ##0).
 * Based on jquery-mask-plugin ^1.14.16.
 */
class InputMaskExtention
{
	initialize(naja) {
		naja.snippetHandler.addEventListener('afterUpdate', (event) => this.#attach(event.detail.snippet));
		this.#attach(document);
	}

	#attach(snippet) {
		let elements = [...snippet.querySelectorAll('input[data-mask]')];

		if (snippet.matches?.('input[data-mask]')) {
			elements.unshift(snippet);
		}

		elements.forEach((element) => {
			if (element.dataset.maskAttached !== undefined) return;

			const mask = element.dataset.mask;
			const grouped = mask === '# ##0' && element.dataset.maskReverse === 'true';

			if (!mask.includes('0') || (mask.includes('#') && !grouped)) {
				console.error('Unsupported digit mask:', mask);
				return;
			}

			element.dataset.maskAttached = '';
			element.setAttribute('autocomplete', 'off');

			if (!grouped) element.setAttribute('maxlength', mask.length);

			element.addEventListener('input', () => this.#apply(element, grouped));
			this.#apply(element, grouped);
		});
	}

	#apply(element, grouped) {
		const value = element.value;
		const caret = element.selectionStart;
		const mask = element.dataset.mask;
		const limit = grouped ? undefined : [...mask].filter((character) => character === '0').length;
		const digits = value.replace(/\D/g, '').slice(0, limit);
		let formatted = '';

		if (grouped) {
			formatted = digits.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

		} else {
			let index = 0;

			for (const character of mask) {
				if (index >= digits.length) break;
				formatted += character === '0' ? digits[index++] : character;
			}
		}

		if (value !== formatted) element.value = formatted;
		if (document.activeElement !== element || caret === null) return;

		let remaining = Math.min(value.slice(0, caret).replace(/\D/g, '').length, digits.length);
		let position = 0;

		while (position < formatted.length && remaining > 0) {
			if (/\d/.test(formatted[position])) remaining--;
			position++;
		}

		element.setSelectionRange(position, position);
	}
}

// ? Auto register the extension in Naja.js
if (typeof naja !== 'undefined') {
	naja?.registerExtension(new InputMaskExtention);
}
