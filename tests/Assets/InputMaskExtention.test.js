const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../../assets/InputMaskExtention.js'), 'utf8');

function input(mask, value = '', reverse = false) {
	const listeners = [];
	const attributes = {};

	return {
		dataset: { mask, ...(reverse ? { maskReverse: 'true' } : {}) },
		value,
		selectionStart: value.length,
		attributes,
		listeners,
		matches: () => true,
		querySelectorAll: () => [],
		setAttribute(name, value) { attributes[name] = value; },
		addEventListener(name, listener) {
			if (name === 'input') listeners.push(listener);
		},
		setSelectionRange(start, end) {
			this.selectionStart = start;
			this.selectionEnd = end;
		},
		edit(value, caret) {
			this.value = value;
			this.selectionStart = caret;
			listeners.forEach((listener) => listener());
		},
	};
}

function setup(elements) {
	const callbacks = {};
	const errors = [];
	const document = { activeElement: null, querySelectorAll: () => elements };
	const naja = {
		snippetHandler: {
			addEventListener(name, callback) { callbacks[name] = callback; },
		},
		registerExtension(extension) { extension.initialize(this); },
	};

	vm.runInNewContext(source, {
		document,
		naja,
		console: { error: (...args) => errors.push(args) },
	});

	return {
		document,
		errors,
		update(snippet) { callbacks.afterUpdate({ detail: { snippet } }); },
	};
}

test('formats existing and pasted values for all fixed masks', () => {
	const cases = [
		['0000 / 00', '202601', '2026 / 01'],
		['000 00', '12345', '123 45'],
		['000000/0000', '1234567890', '123456/7890'],
		['000000000', '123456789', '123456789'],
		['000 00 000', '12345678', '123 45 678'],
	];
	const elements = cases.map(([mask, value]) => input(mask, value));
	setup(elements);

	elements.forEach((element, index) => {
		assert.equal(element.value, cases[index][2]);
		assert.equal(element.attributes.maxlength, cases[index][0].length);
		element.edit('a' + cases[index][1] + '999', 30);
		assert.equal(element.value, cases[index][2]);
	});
});

test('groups reverse amounts without limiting the number of digits', () => {
	const amount = input('# ##0', '1234567', true);
	const { document } = setup([amount]);
	assert.equal(amount.value, '1 234 567');
	assert.equal(amount.attributes.maxlength, undefined);
	document.activeElement = amount;

	amount.edit('123456789012345678901', 21);
	assert.equal(amount.value, '123 456 789 012 345 678 901');
	assert.equal(amount.selectionStart, amount.value.length);
	amount.edit('00x012', 6);
	assert.equal(amount.value, '00 012');
});

test('keeps the caret at the edited digit when separators move or are deleted', () => {
	const period = input('0000 / 00', '202601');
	const amount = input('# ##0', '12345678', true);
	const { document } = setup([period, amount]);

	document.activeElement = period;
	period.edit('2026 /01', 6);
	assert.equal(period.value, '2026 / 01');
	assert.equal(period.selectionStart, 4);
	period.edit('202 / 01', 3);
	assert.equal(period.value, '2020 / 1');
	assert.equal(period.selectionStart, 3);

	document.activeElement = amount;
	amount.edit('12 3945 678', 5);
	assert.equal(amount.value, '123 945 678');
	assert.equal(amount.selectionStart, 5);
	amount.edit('123 945 678', 0);
	assert.equal(amount.selectionStart, 0);
});

test('attaches once to snippet roots and descendants, formatting new values', () => {
	const { update } = setup([]);
	const root = input('000 00', '12345');
	update(root);
	update(root);
	assert.equal(root.value, '123 45');
	assert.equal(root.listeners.length, 1);

	const child = input('# ##0', '12345', true);
	const snippet = { matches: () => false, querySelectorAll: () => [child] };
	update(snippet);
	update(snippet);
	assert.equal(child.value, '12 345');
	assert.equal(child.listeners.length, 1);
});

test('reports unsupported recursive masks instead of silently corrupting values', () => {
	const unsupported = input('# 000', '12345', true);
	const { errors } = setup([unsupported]);
	assert.equal(errors.length, 1);
	assert.equal(unsupported.value, '12345');
	assert.equal(unsupported.listeners.length, 0);
});
