const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {JSDOM} = require('jsdom');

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

module.exports = {setup};
