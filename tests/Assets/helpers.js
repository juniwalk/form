const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {JSDOM} = require('jsdom');
const assert = require('node:assert/strict');

function setup(t, asset, html = '', globals = {}, url = 'https://example.test/') {
	const dom = new JSDOM(html, {url, runScripts: 'outside-only'});
	t.after(() => dom.window.close());
	const {window} = dom;
	const naja = new window.EventTarget();
	naja.snippetHandler = new window.EventTarget();
	naja.registerExtension = (extension) => { naja.extension = extension; };
	Object.assign(window, {naja}, globals);

	const source = fs.readFileSync(path.join(__dirname, '../../assets', asset), 'utf8');
	vm.runInContext(source, dom.getInternalVMContext(), {filename: asset});
	naja.extension.initialize(naja);

	return {
		window,
		document: window.document,
		naja,
		extension: naja.extension,
		update(snippet) {
			naja.snippetHandler.dispatchEvent(new window.CustomEvent('afterUpdate', {detail: {snippet}}));
		},
	};
}

function setupIntegration(t, assets, html = '', url = 'https://example.test/') {
	const dom = new JSDOM(html, {url, runScripts: 'outside-only'});
	const {window} = dom;
	const errors = [];
	window.addEventListener('error', (event) => errors.push(event.error));
	t.after(() => {
		window.document.querySelectorAll('input, select').forEach((element) => element.tomselect?.destroy());
		window.$('.summernote').each(function() {
			if (window.$(this).data('summernote')) window.$(this).summernote('destroy');
		});
		window.close();
		assert.deepEqual(errors, [], 'Browser event handlers must not throw');
	});

	// jsdom lacks Fetch APIs; only the network boundary is stubbed.
	Object.assign(window, {Headers, Request, AbortController});
	window.fetch = () => { throw new Error('Unexpected network request'); };
	const context = dom.getInternalVMContext();
	for (const dependency of [
		'naja',
		'nette-forms',
		'tom-select/dist/js/tom-select.complete.js',
		'jquery',
		'summernote/dist/summernote-lite.js',
	]) {
		const filename = require.resolve(dependency);
		vm.runInContext(fs.readFileSync(filename, 'utf8'), context, {filename});
	}
	for (const asset of assets) {
		const filename = path.join(__dirname, '../../assets', asset);
		vm.runInContext(fs.readFileSync(filename, 'utf8'), context, {filename});
	}
	window.naja.initialize({history: false});
	return {window, document: window.document, naja: window.naja};
}

module.exports = {setup, setupIntegration};
