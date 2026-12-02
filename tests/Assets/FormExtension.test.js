const assert = require('node:assert/strict');
const test = require('node:test');
const {setup} = require('./helpers');

function setupForm(t, html = '', validateControl = () => true) {
	return setup(t, 'FormExtension.js', html, {Nette: {validateControl}});
}

test('shows server and Nette validation errors and clears them on input', (t) => {
	let validated;
	const {window, document} = setupForm(t, '<input data-invalid><input id="client">', function(element) {
		assert.equal(this, window.Nette);
		validated = element;
		return false;
	});
	const server = document.querySelector('[class="is-invalid"]');
	assert.equal(server.validationMessage, 'Invalid field');
	assert.equal(server.hasAttribute('data-invalid'), false);
	server.dispatchEvent(new window.Event('input'));
	assert.equal(server.validationMessage, '');
	assert.equal(server.classList.contains('is-invalid'), false);

	const client = document.getElementById('client');
	client.tomselect = {wrapper: document.createElement('div')};
	assert.equal(window.Nette.validateControl(client), false);
	assert.equal(validated, client);
	assert.equal(client.tomselect.wrapper.classList.contains('is-invalid'), true);
	client.dispatchEvent(new window.Event('input'));
	assert.equal(client.tomselect.wrapper.classList.contains('is-invalid'), false);
});

test('inserts text at selections through buttons and success payloads', (t) => {
	const {window, document, naja} = setupForm(t, `
		<textarea id="text">hello world</textarea>
		<button data-target="text" data-insert="there"></button>
		<div class="tooltip show"></div><div class="popover show"></div><div class="tooltip"></div>
	`);
	const input = document.getElementById('text');
	input.setSelectionRange(6, 11);
	document.querySelector('button').click();
	assert.equal(input.value, 'hello there');
	assert.equal(input.selectionStart, 11);
	assert.equal(document.activeElement, input);
	input.setSelectionRange(0, 5);
	naja.dispatchEvent(new window.CustomEvent('success', {detail: {payload: {control: 'text', snippet: 'Hi'}}}));
	assert.equal(input.value, 'Hi there');
	assert.equal(document.querySelectorAll('.tooltip.show, .popover.show').length, 0);
	assert.equal(document.querySelectorAll('.tooltip').length, 1);
	naja.dispatchEvent(new window.CustomEvent('success', {detail: {payload: {}}}));
	assert.equal(input.value, 'Hi there');
});

test('updates counters at color thresholds and initializes range and required labels', (t) => {
	const {window, document} = setupForm(t, `
		<label for="text">Text</label><input id="text" maxlength="100" required>
		<span data-target="text" data-count="maxlength"></span>
		<div class="range-slider"><input type="range" value="25"><span class="range-value"></span></div>
	`);
	const input = document.getElementById('text');
	const count = document.querySelector('[data-count]');
	for (const [length, color] of [[0, 'success'], [50, 'success'], [51, 'warning'], [75, 'warning'], [76, 'danger'], [100, 'secondary']]) {
		input.value = 'a'.repeat(length);
		input.dispatchEvent(new window.Event('input'));
		assert.equal(count.textContent, String(100 - length));
		assert.equal(count.className, `text-bg-${color}`);
	}
	assert.equal(document.querySelector('label .required-indicator').textContent, ' (required)');
	assert.equal(document.querySelector('.range-value').textContent, '25');
	const range = document.querySelector('[type="range"]');
	range.value = '80';
	range.dispatchEvent(new window.Event('input'));
	assert.equal(document.querySelector('.range-value').textContent, '80');
});

test('toggles password visibility and clears text and checkbox values with events', (t) => {
	const {window, document} = setupForm(t, `
		<input type="password" data-toggle="password">
		<div class="form-group"><input value="Text" data-toggle="clear"></div>
		<div class="form-group"><input type="checkbox" checked data-toggle="clear"></div>
	`);
	const password = document.querySelector('[data-toggle="password"]');
	const toggle = password.parentNode.querySelector('button');
	toggle.click();
	assert.equal(password.type, 'text');
	assert.equal(toggle.classList.contains('active'), true);
	assert.equal(toggle.querySelector('i').classList.contains('fa-eye-slash'), true);
	toggle.click();
	assert.equal(password.type, 'password');
	assert.equal(toggle.classList.contains('active'), false);

	for (const input of document.querySelectorAll('[data-toggle="clear"]')) {
		const events = [];
		input.addEventListener('input', () => events.push('input'));
		input.addEventListener('change', () => events.push('change'));
		const button = input.closest('.form-group').querySelector('button');
		assert.equal(button.classList.contains('d-none'), false);
		button.click();
		assert.equal(button.classList.contains('d-none'), true);
		if (input.type === 'checkbox') {
			assert.equal(input.checked, false);
			assert.deepEqual(events, ['change']);
		} else {
			assert.equal(input.value, '');
			assert.deepEqual(events, ['input', 'change']);
		}
	}
	assert.equal(window.document.querySelectorAll('.btn-toolbar').length, 2);
});

test('sends signals on the appropriate events without the form action field', (t) => {
	const {window, document, naja} = setupForm(t, `
		<form><input name="_do" value="save"><input name="title" value="Title">
		<button type="button" data-signal="/button/__value" value="go"></button>
		<input type="datetime-local" data-signal="/date/__value" value="2026-01-01T12:00">
		<select data-signal="/select/__value"><option value="one">One</option></select></form>
	`);
	const requests = [];
	naja.makeRequest = (...args) => requests.push(args);
	document.querySelector('button').click();
	document.querySelector('[type="datetime-local"]').dispatchEvent(new window.Event('blur'));
	document.querySelector('select').dispatchEvent(new window.Event('change'));
	assert.deepEqual(requests.map(([method, url]) => [method, url]), [
		['POST', '/button/go'], ['POST', '/date/2026-01-01T12:00'], ['POST', '/select/one'],
	]);
	for (const [, , data] of requests) {
		assert.equal(data.has('_do'), false);
		assert.equal(data.get('title'), 'Title');
	}
});

test('initializes snippet controls and resets forms when modals are hidden', (t) => {
	const {window, document, update} = setupForm(t);
	const snippet = document.createElement('section');
	snippet.innerHTML = '<div class="modal"><form><input data-invalid value="Initial"></form></div>';
	document.body.append(snippet);
	update(snippet);
	const input = snippet.querySelector('input');
	assert.equal(input.classList.contains('is-invalid'), true);
	input.value = 'Changed';
	snippet.querySelector('.modal').dispatchEvent(new window.Event('hidden.bs.modal'));
	assert.equal(input.value, 'Initial');
});
