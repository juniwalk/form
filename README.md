Form
====

[![GitHub Release](https://img.shields.io/github/release/juniwalk/form.svg?style=flat-square)](https://github.com/juniwalk/form/releases)
[![Total Donwloads](https://img.shields.io/packagist/dt/juniwalk/form.svg?style=flat-square)](https://packagist.org/packages/juniwalk/form)
[![License](https://img.shields.io/packagist/l/juniwalk/form.svg?style=flat-square)](https://mit-license.org)

Nice to have tools for nette/form in nette framework.

## JavaScript tests

Run `pnpm install`, then `pnpm test` to run all asset tests.
Use Node.js 22.22.2+, 24.15.0+, or 26+ (as required by jsdom).
`@napi-rs/canvas` supplies the font detection APIs needed by Summernote in jsdom.

The suite includes focused unit tests and jsdom integration tests using real
Naja, Nette Forms, Tom Select, jQuery, and Summernote (the standalone lite build).
Integration tests stub only network requests; they do not verify browser layout
or visual positioning.

Run integration tests alone with `pnpm exec node --test tests/Assets/Integration.test.js`.

Summernote changes synchronize the original field and emit a bubbling `input`
event so form listeners, including dirty tracking, observe the updated value.
