const assert = require('node:assert/strict');
const test = require('node:test');
const {setupIntegration} = require('./helpers');

test('real Nette validation marks Tom Select invalid and editing clears the error', (t) => {
	const {window, document} = setupIntegration(t, ['FormSelectExtension.js', 'FormExtension.js'], `
		<form><select name="category" data-nette-rules='[{"op":":filled","msg":"Choose a category"}]'>
			<option value=""></option><option value="books">Books</option>
		</select></form>
	`);
	const select = document.querySelector('select');
	assert.ok(select.tomselect instanceof window.TomSelect);
	assert.equal(window.Nette.validateControl(select), false);
	assert.equal(window.Nette.formErrors[0].message, 'Choose a category');
	assert.equal(select.validationMessage, 'Invalid field');
	assert.equal(select.tomselect.wrapper.classList.contains('is-invalid'), true);

	select.tomselect.setValue('books');
	assert.equal(select.validationMessage, '');
	assert.equal(select.tomselect.wrapper.classList.contains('is-invalid'), false);
	assert.equal(window.Nette.validateControl(select), true);
});

test('Tom Select changes and clear buttons update the underlying form and dirty tracking', (t) => {
	const {window, document} = setupIntegration(t, [
		'FormSelectExtension.js', 'FormExtension.js', 'FormDirtyExtension.js',
	], `
		<form data-check-dirty="true"><div class="form-group">
			<select name="category" data-toggle="clear">
				<option value=""></option><option value="books">Books</option>
			</select>
		</div></form>
	`);
	const form = document.querySelector('form');
	const select = form.elements.category;
	const clear = document.querySelector('.btn-toolbar button');
	assert.equal(clear.classList.contains('d-none'), true);
	assert.equal(form.dataset.isDirty, 'false');

	select.tomselect.setValue('books');
	assert.equal(new window.FormData(form).get('category'), 'books');
	assert.equal(form.dataset.isDirty, 'true');
	assert.equal(clear.classList.contains('d-none'), false);
	clear.click();
	assert.equal(select.tomselect.getValue(), '');
	assert.equal(new window.FormData(form).get('category'), '');
	assert.equal(form.dataset.isDirty, 'false');
	assert.equal(clear.classList.contains('d-none'), true);
});

test('real Naja snippet replacement initializes selects, masks, validation and dirty tracking', async (t) => {
	const {window, document, naja} = setupIntegration(t, [
		'FormSelectExtension.js', 'InputMaskExtention.js', 'FormExtension.js', 'FormDirtyExtension.js',
	], '<section id="snippet-form"></section>');
	await naja.snippetHandler.updateSnippets({
		'snippet-form': `<form data-check-dirty="true">
			<input name="code" data-mask="000-00" value="12345">
			<select name="category"><option value="books">Books</option></select>
			<input name="invalid" data-invalid>
		</form>`,
	});
	const form = document.querySelector('form');
	assert.equal(form.elements.code.value, '123-45');
	assert.ok(form.elements.category.tomselect instanceof window.TomSelect);
	assert.equal(form.elements.invalid.validationMessage, 'Invalid field');
	assert.equal(form.dataset.isDirty, 'false');
	form.elements.code.value = '98765';
	form.elements.code.dispatchEvent(new window.Event('input', {bubbles: true}));
	assert.equal(new window.FormData(form).get('code'), '987-65');
	assert.equal(form.dataset.isDirty, 'true');
});

test('Tom Select loads paginated options through real Naja requests', {timeout: 5000}, async (t) => {
	const {window, document, naja} = setupIntegration(t, ['FormSelectExtension.js', 'FormExtension.js'], `
		<form data-form-name="filter"><select name="category" data-search="/search"></select></form>
	`, 'https://example.test/?filter-category=books&unrelated=ignored');
	const requests = [];
	window.fetch = async (request) => {
		const url = new URL(request.url);
		requests.push(url);
		assert.equal(request.method, 'GET');
		assert.equal(request.headers.get('X-Requested-With'), 'XMLHttpRequest');
		assert.equal(request.headers.get('Accept'), 'application/json');
		assert.equal(url.searchParams.get('filter-category'), 'books');
		assert.equal(url.searchParams.get('filter-term'), 'Book');
		assert.equal(url.searchParams.has('unrelated'), false);
		const page = Number(url.searchParams.get('filter-page'));
		return Response.json({
			results: [{id: String(page), text: `Book ${page}`, group: 'Books'}],
			pagination: {page, more: page === 1},
		});
	};
	const errors = [];
	naja.addEventListener('error', (event) => errors.push(event.detail.error));
	const select = document.querySelector('select').tomselect;
	const loaded = new Promise((resolve) => select.on('load', resolve));
	select.control_input.value = 'Book';
	select.control_input.dispatchEvent(new window.Event('input', {bubbles: true}));
	await loaded;
	assert.deepEqual(errors, []);
	assert.deepEqual(requests.map((url) => url.searchParams.get('filter-page')), ['1', '2']);
	assert.equal(select.options['1'].text, 'Book 1');
	assert.equal(select.options['2'].text, 'Book 2');
	assert.equal(select.optgroups.Books.group, 'Books');
	assert.equal(select.loading, 0);
	select.setValue('2');
	assert.equal(new window.FormData(document.querySelector('form')).get('category'), '2');
});

test('real Naja success payload inserts text and removes visible overlays', async (t) => {
	const {window, document, naja} = setupIntegration(t, ['FormExtension.js'], `
		<textarea id="message">Hello world</textarea>
		<div class="tooltip show"></div><div class="popover show"></div>
	`);
	window.fetch = async () => Response.json({control: 'message', snippet: 'there'});
	const input = document.getElementById('message');
	input.setSelectionRange(6, 11);
	await naja.makeRequest('GET', '/insert');
	assert.equal(input.value, 'Hello there');
	assert.equal(input.selectionStart, 11);
	assert.equal(document.activeElement, input);
	assert.equal(document.querySelectorAll('.tooltip.show, .popover.show').length, 0);
});

test('real Summernote editing synchronizes form values and initializes snippet editors', {timeout: 5000}, async (t) => {
	const {window, document, naja} = setupIntegration(t, [
		'FormTextareaExtension.js', 'FormDirtyExtension.js',
	], `
		<form data-check-dirty="true">
			<textarea name="message" class="summernote" placeholder="Write a message"><p>Initial</p></textarea>
		</form>
		<section id="snippet-editor"></section>
	`);
	const textarea = document.querySelector('textarea');
	const editor = window.$(textarea).data('summernote');
	assert.ok(editor);
	assert.equal(editor.layoutInfo.editingArea.find('.note-placeholder').text(), 'Write a message');
	const editable = editor.layoutInfo.editable[0];
	const changed = new Promise((resolve) => window.$(textarea).one('summernote.change', resolve));
	editable.innerHTML = '<p>Edited</p>';
	editable.dispatchEvent(new window.Event('input', {bubbles: true}));
	await changed;
	assert.equal(textarea.value, '<p>Edited</p>');
	assert.equal(new window.FormData(textarea.form).get('message'), '<p>Edited</p>');
	assert.equal(textarea.form.dataset.isDirty, 'true');
	window.$(textarea).summernote('code', '<p>Initial</p>');
	assert.equal(textarea.form.dataset.isDirty, 'false');

	await naja.snippetHandler.updateSnippets({
		'snippet-editor': '<textarea class="summernote"><p>Snippet</p></textarea>',
	});
	const snippetTextarea = document.querySelector('#snippet-editor textarea');
	assert.ok(window.$(snippetTextarea).data('summernote'));
	window.$(snippetTextarea).summernote('code', '<p>Updated snippet</p>');
	assert.equal(snippetTextarea.value, '<p>Updated snippet</p>');
	assert.equal(document.querySelectorAll('.note-editor').length, 2);
});
