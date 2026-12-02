const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../../assets/InputMaskExtention.js'), 'utf8');

function input(mask, value = '', reverse = false) {
	const listeners = [];
	const attributes = {};
	const events = {};

	return {
		dataset: {mask, ...(reverse ? {maskReverse: 'true'} : {})},
		value,
		selectionStart: value.length,
		selectionEnd: value.length,
		attributes,
		listeners,
		matches: () => true,
		querySelectorAll: () => [],
		setAttribute(name, value) { attributes[name] = value; },
		removeAttribute(name) { delete attributes[name]; },
		addEventListener(name, listener) {
			(events[name] ??= []).push(listener);
			if (name === 'input') listeners.push(listener);
		},
		dispatchEvent(event) {
			events[event.type]?.forEach((listener) => listener(event));
		},
		select() { this.setSelectionRange(0, this.value.length); },
		setSelectionRange(start, end) {
			this.selectionStart = start;
			this.selectionEnd = end;
		},
		edit(value, caret) {
			this.value = value;
			this.selectionStart = caret;
			this.selectionEnd = caret;
			this.dispatchEvent({type: 'input'});
		},
	};
}

function setup(elements) {
	const callbacks = {};
	const document = {activeElement: null, querySelectorAll: () => elements};
	const naja = {
		snippetHandler: {
			addEventListener(name, callback) { callbacks[name] = callback; },
		},
		registerExtension(extension) { extension.initialize(this); },
	};
	vm.runInNewContext(source, {document, naja});
	return {
		document,
		update(snippet) { callbacks.afterUpdate({detail: {snippet}}); },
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
	const {document} = setup([amount]);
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
	const {document} = setup([period, amount]);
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
	const {update} = setup([]);
	const root = input('000 00', '12345');
	update(root);
	update(root);
	assert.equal(root.value, '123 45');
	assert.equal(root.listeners.length, 1);
	const child = input('# ##0', '12345', true);
	const snippet = {matches: () => false, querySelectorAll: () => [child]};
	update(snippet);
	update(snippet);
	assert.equal(child.value, '12 345');
	assert.equal(child.listeners.length, 1);
});

test('supports recursive masks in both directions, fixed reverse masks, and mixed tokens', () => {
	const cases = [
		['# 000', '12345', true, '12 345'],
		['#.##0,00', '123456789', true, '1.234.567,89'],
		['##0,00%', '12345', true, '123,45%'],
		['000.000,00', '12345', true, '123,45'],
		['0#', '123456789', false, '123456789'],
		['AAA 000-S0S', 'aB1123c4D', false, 'aB1 123-c4D'],
		['(000) 000-0000', '1234567890', false, '(123) 456-7890'],
		['0000 / 00', '2026', false, '2026'],
		['00%', '12', false, '12%'],
		['099.099.099.099', '1.23.4.255', false, '1.23.4.255'],
	];
	const elements = cases.map(([mask, value, reverse]) => input(mask, value, reverse));
	setup(elements);
	elements.forEach((element, index) => assert.equal(element.value, cases[index][3]));
});

test('blur options clear incomplete values but retain complete optional and recursive masks', () => {
	const incomplete = input('000-00', '12');
	incomplete.dataset.maskClearifnotmatch = 'true';
	incomplete.dataset.maskSelectonfocus = 'true';
	const optional = input('099', '1');
	optional.dataset.maskClearifnotmatch = 'true';
	const recursive = input('# ##0', '1234567', true);
	recursive.dataset.maskClearifnotmatch = 'true';
	setup([incomplete, optional, recursive]);
	incomplete.dispatchEvent({type: 'focus'});
	assert.equal(incomplete.selectionStart, 0);
	assert.equal(incomplete.selectionEnd, 2);
	for (const field of [incomplete, optional, recursive]) field.dispatchEvent({type: 'blur'});
	assert.equal(incomplete.value, '');
	assert.equal(optional.value, '1');
	assert.equal(recursive.value, '1 234 567');
});

test('composition is deferred and selections survive mixed tokens and reverse truncation', () => {
	const field = input('AA-00');
	const {document, update} = setup([field]);
	document.activeElement = field;
	field.dispatchEvent({type: 'compositionstart'});
	field.edit('aB12', 4);
	assert.equal(field.value, 'aB12');
	field.dispatchEvent({type: 'compositionend'});
	assert.equal(field.value, 'aB-12');
	assert.equal(field.selectionStart, 5);
	field.value = 'a!B12';
	field.setSelectionRange(1, 4);
	field.dispatchEvent({type: 'input'});
	assert.equal(field.value, 'aB-12');
	assert.equal(field.selectionStart, 1);
	assert.equal(field.selectionEnd, 4);
	field.dataset.mask = '000';
	field.dataset.maskReverse = 'true';
	update(field);
	field.edit('12345', 5);
	assert.equal(field.value, '345');
	assert.equal(field.selectionStart, 3);
	assert.equal(field.listeners.length, 1);
});

test('recursive masks remain stable at grouping boundaries and filter invalid characters', () => {
	const field = input('# ##0', '', true);
	setup([field]);
	for (const [value, expected] of [
		['123', '123'],
		['123456', '123 456'],
		['123456789', '123 456 789'],
		['12x3456', '123 456'],
	]) {
		field.edit(value, value.length);
		assert.equal(field.value, expected);
		field.edit(field.value, field.value.length);
		assert.equal(field.value, expected);
	}
});
