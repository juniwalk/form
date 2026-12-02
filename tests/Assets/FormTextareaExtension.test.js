const assert = require('node:assert/strict');
const test = require('node:test');
const {setup} = require('./helpers');

test('reports missing editor dependencies without attaching snippet handlers', (t) => {
	for (const [globals, expected] of [
		[{}, 'Missing jQuery framework'],
		[{jQuery: {}, $: {fn: {}}}, 'Missing Summernote component'],
	]) {
		const messages = [];
		const {document, update} = setup(t, 'FormTextareaExtension.js', '', {
			...globals, console: {log: (message) => messages.push(message)},
		});
		update(document);
		assert.deepEqual(messages, [expected]);
	}
});

test('initializes Summernote on document and updated snippets with editor options', (t) => {
	const calls = [];
	function $(selector, root) {
		return {summernote: (options) => calls.push({selector, root, options})};
	}
	$.fn = {summernote() {}};
	const {document, update} = setup(t, 'FormTextareaExtension.js', '', {jQuery: $, $});
	const snippet = document.createElement('section');
	update(snippet);
	assert.equal(calls.length, 2);
	assert.equal(calls[0].root, document);
	assert.equal(calls[1].root, snippet);
	for (const {selector, options} of calls) {
		assert.equal(selector, '.summernote');
		assert.equal(options.disableDragAndDrop, true);
		assert.equal(options.inheritPlaceholder, true);
		assert.equal(options.codeviewIframeFilter, false);
		assert.equal(typeof options.callbacks.onChange, 'function');
		assert.ok(options.toolbar.some(([group, tools]) => group === 'insert' && tools.includes('picture')));
	}
});
