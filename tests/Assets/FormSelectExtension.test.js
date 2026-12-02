const assert = require('node:assert/strict');
const test = require('node:test');
const {setup} = require('./helpers');

function setupSelect(t, html, globals = {}, url) {
	const instances = [];
	class TomSelect {
		constructor(element, options) {
			this.element = element;
			this.settings = options;
			this.options = {};
			element.tomselect = this;
			instances.push(this);
		}
	}
	return {...setup(t, 'FormSelectExtension.js', html, {TomSelect, ...globals}, url), instances};
}

test('skips missing TomSelect and custom selects, attaching snippet controls only once', (t) => {
	const missing = setup(t, 'FormSelectExtension.js', '<select></select>');
	assert.equal(missing.document.querySelector('select').tomselect, undefined);
	const {document, update, instances} = setupSelect(t, `
		<select></select><select class="custom-select"></select>
		<select class="custom-select tom-select"></select><input class="tom-select">
	`);
	assert.equal(instances.length, 3);
	update(document);
	assert.equal(instances.length, 3);
	const snippet = document.createElement('section');
	snippet.innerHTML = '<select></select>';
	update(snippet);
	assert.equal(instances.length, 4);
});

test('configures tag, multiple, no-search and clear-on-select controls', (t) => {
	const {instances} = setupSelect(t, `
		<input class="tom-select" data-tags data-create-on-blur data-pattern="[a-z]+" data-delimiter=";">
		<select multiple data-clear-on-select></select>
		<select data-no-search></select>
	`);
	const [tags, multiple, noSearch] = instances.map((instance) => instance.settings);
	assert.equal(tags.create, true);
	assert.equal(tags.createOnBlur, true);
	assert.equal(tags.createFilter, '[a-z]+');
	assert.equal(tags.delimiter, ';');
	assert.equal(tags.mode, 'multi');
	assert.equal(multiple.mode, 'multi');
	assert.deepEqual(Array.from(multiple.plugins), ['caret_position', 'input_autogrow', 'remove_button']);
	assert.equal(noSearch.controlInput, null);
	assert.equal(noSearch.plugins.length, 0);
	const calls = [];
	multiple.onItemAdd.call({
		setTextboxValue: (value) => calls.push(value),
		refreshOptions: (open) => calls.push(open),
	});
	assert.deepEqual(calls, ['', false]);
});

test('renders option text, groups, icons and custom content', (t) => {
	const {document, instances} = setupSelect(t, '<select multiple></select>');
	const {render} = instances[0].settings;
	const escape = (value) => value;
	const container = document.createElement('div');
	container.innerHTML = render.option({text: '<b>Text</b>', icon: 'fa-star', color: 'text-danger'}, escape);
	assert.equal(container.querySelector('b'), null);
	assert.equal(container.querySelector('.text-truncate').textContent, '<b>Text</b>');
	assert.ok(container.querySelector('.dropdown-item i.fa-star.text-danger'));
	container.innerHTML = render.item({text: 'Text', group: 'Group', color: 'text-success'}, escape);
	assert.ok(container.querySelector('.bg-success'));
	assert.equal(container.textContent, 'Group - Text');
	container.innerHTML = render.option({text: 'Text', content: '<strong>Custom</strong>'}, escape);
	assert.equal(container.querySelector('strong').textContent, 'Custom');
});

test('builds search URLs with current form parameters and preloads short first pages', async (t) => {
	const {instances, naja} = setupSelect(t, `
		<form data-form-name="filter"><select data-search="/search?fixed=1"></select></form>
	`, {}, 'https://example.test/?filter-category=books&unrelated=ignored');
	const select = instances[0];
	const url = select.settings.firstUrl('a & b');
	assert.equal(url.pathname, '/search');
	assert.equal(url.searchParams.get('fixed'), '1');
	assert.equal(url.searchParams.get('filter-category'), 'books');
	assert.equal(url.searchParams.get('filter-term'), 'a & b');
	assert.equal(url.searchParams.get('filter-page'), '1');
	assert.equal(url.searchParams.has('unrelated'), false);
	const requests = [];
	const groups = [];
	const nextUrls = [];
	select.getUrl = () => url;
	select.addOptionGroup = (group, data) => groups.push([group, data.group]);
	select.setNextUrl = (query, nextUrl) => nextUrls.push([query, nextUrl]);
	naja.makeRequest = async (method, pageUrl, data, options) => {
		requests.push([method, pageUrl.searchParams.get('filter-page'), Object.keys(data).length, options.history]);
		const page = Number(pageUrl.searchParams.get('filter-page'));
		return {
			results: [{id: page, text: `Page ${page}`, group: 'Books'}],
			pagination: {page, more: page === 1},
		};
	};
	const items = await new Promise((resolve) => select.settings.load('a & b', resolve));
	assert.deepEqual(items.map((item) => item.id), [1, 2]);
	assert.deepEqual(requests, [['GET', '1', 0, false], ['GET', '2', 0, false]]);
	assert.deepEqual(groups, [['Books', 'Books'], ['Books', 'Books']]);
	assert.equal(nextUrls[0][0], 'a & b');
	assert.equal(nextUrls[0][1].searchParams.get('filter-page'), '2');
});

test('completes loading on request failure and retains first-page results when preloading fails', async (t) => {
	const {instances, naja} = setupSelect(t, '<form data-form-name="filter"><select data-search="/search"></select></form>');
	const select = instances[0];
	select.getUrl = () => select.settings.firstUrl('query');
	select.addOptionGroup = () => {};
	select.setNextUrl = () => {};
	naja.makeRequest = async () => { throw new Error('Request failed'); };
	assert.equal(await new Promise((resolve) => select.settings.load('query', resolve)), undefined);
	naja.makeRequest = async (method, url) => {
		if (url.searchParams.get('filter-page') === '2') throw new Error('Next page failed');
		return {results: [{id: 1}], pagination: {page: 1, more: true}};
	};
	const items = await new Promise((resolve) => select.settings.load('query', resolve));
	assert.deepEqual(items.map((item) => item.id), [1]);
});

test('updates and destroys Popper and its resize observer through lifecycle callbacks', (t) => {
	const calls = [];
	const {instances} = setupSelect(t, '<select></select>', {
		Popper: {createPopper: (control, dropdown) => {
			calls.push(['create', control, dropdown]);
			return {update: () => calls.push('update'), destroy: () => calls.push('destroy')};
		}},
		ResizeObserver: class {
			constructor(callback) { this.callback = callback; }
			observe(control) { calls.push(['observe', control]); }
			disconnect() { calls.push('disconnect'); }
		},
	});
	const select = instances[0];
	select.control = 'control';
	select.dropdown = 'dropdown';
	select.settings.onInitialize.call(select);
	select.popperObserver.callback();
	select.settings.onDropdownOpen.call(select);
	select.settings.onDestroy.call(select);
	assert.deepEqual(calls, [
		['create', 'control', 'dropdown'], ['observe', 'control'], 'update', 'update', 'disconnect', 'destroy',
	]);
});
