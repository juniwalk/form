const assert = require('node:assert/strict');
const test = require('node:test');
const {setup} = require('./helpers');

test('tracks changed form values, reverting values, and submission baselines', (t) => {
	const {window, document} = setup(t, 'FormDirtyExtension.js', `
		<form data-check-dirty="true"><input name="title" value="Initial"></form>
		<form><input name="ignored"></form>
	`);
	const form = document.querySelector('form');
	const input = form.elements.title;
	assert.equal(form.dataset.isDirty, 'false');
	assert.equal(document.querySelectorAll('form')[1].dataset.isDirty, undefined);
	assert.equal(window.onbeforeunload(), undefined);

	input.value = 'Edited';
	input.dispatchEvent(new window.Event('input', {bubbles: true}));
	assert.equal(form.dataset.isDirty, 'true');
	assert.equal(window.onbeforeunload(), 'You have unsaved changes.');

	input.value = 'Initial';
	input.dispatchEvent(new window.Event('change', {bubbles: true}));
	assert.equal(form.dataset.isDirty, 'false');

	input.value = 'Submitted';
	form.dispatchEvent(new window.Event('submit'));
	input.dispatchEvent(new window.Event('input', {bubbles: true}));
	assert.equal(form.dataset.isDirty, 'false');
	assert.equal(window.onbeforeunload(), undefined);
});

test('blocks closing dirty modals until confirmed and preserves clean modal closing', (t) => {
	let confirmed = false;
	let confirmations = 0;
	const {window, document} = setup(t, 'FormDirtyExtension.js', `
		<div class="modal"><form data-check-dirty="true"><input name="title"></form></div>
	`, {confirm: () => { confirmations++; return confirmed; }});
	const modal = document.querySelector('.modal');
	const form = modal.querySelector('form');
	const close = () => modal.dispatchEvent(new window.Event('hide.bs.modal', {cancelable: true}));
	assert.equal(close(), true);
	assert.equal(confirmations, 0);
	form.elements.title.value = 'Changed';
	form.dispatchEvent(new window.Event('change'));
	assert.equal(close(), false);
	assert.equal(form.dataset.isDirty, 'true');
	confirmed = true;
	assert.equal(close(), true);
	assert.equal(form.dataset.isDirty, 'false');
	assert.equal(window.onbeforeunload(), undefined);
});

test('attaches dirty tracking to forms loaded in snippets', (t) => {
	const {window, document, update, extension} = setup(t, 'FormDirtyExtension.js');
	const snippet = document.createElement('section');
	snippet.innerHTML = '<form data-check-dirty="true"><input type="checkbox" name="enabled"></form>';
	document.body.append(snippet);
	update(snippet);
	const form = snippet.querySelector('form');
	assert.equal(extension.forms.size, 1);
	form.elements.enabled.checked = true;
	form.dispatchEvent(new window.Event('change'));
	assert.equal(form.dataset.isDirty, 'true');
	form.elements.enabled.checked = false;
	form.dispatchEvent(new window.Event('change'));
	assert.equal(form.dataset.isDirty, 'false');
});
