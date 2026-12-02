<?php declare(strict_types=1);

/**
 * @copyright Martin Procházka (c) 2026
 * @license   MIT License
 */

namespace JuniWalk\Tests\Cases\Attributes;

require __DIR__ . '/../../bootstrap.php';

use JuniWalk\Form\AbstractForm;
use JuniWalk\Form\Attributes\DisableCSRFProtection;
use JuniWalk\Form\Attributes\PreventLeavingWhenDirty;
use JuniWalk\Form\Enums\Layout;
use Tester\Assert;
use Tester\TestCase;

class FixtureForm extends AbstractForm
{
}


#[PreventLeavingWhenDirty(Layout::Modal)]
#[DisableCSRFProtection]
class DecoratedFixtureForm extends AbstractForm
{
}


class AbstractFormTest extends TestCase
{
	public function testDefaultsAndLayout(): void
	{
		$form = new FixtureForm;
		$sourceDir = dirname(__DIR__, 3).'/src';

		Assert::same(Layout::Card, $form->getLayout());
		Assert::same(Layout::Card->path($sourceDir), $form->getLayoutPath());

		$form->setLayout('modal');
		Assert::same(Layout::Modal, $form->getLayout());
		Assert::same($sourceDir.'/templates/@layout-modal.latte', $form->getLayoutPath());
	}


	public function testTemplateFileOverrideAndDefault(): void
	{
		$form = new FixtureForm;
		$form->setTemplateFile('custom.latte');
		Assert::same('custom.latte', $form->getTemplateFile());

		$form->setTemplateFile(null);
		Assert::same(__DIR__.'/templates/FixtureForm.latte', $form->getTemplateFile());
	}


	public function testClassAttributes(): void
	{
		$form = new FixtureForm;
		Assert::false($form->isPreventLeavingWhenDirty());
		Assert::false($form->isProtectionDisabled());

		$decorated = new DecoratedFixtureForm;
		$decorated->setLayout(Layout::Card);
		Assert::false($decorated->isPreventLeavingWhenDirty());
		Assert::true($decorated->isProtectionDisabled());

		$decorated->setLayout(Layout::Modal);
		Assert::true($decorated->isPreventLeavingWhenDirty());
	}
}

(new AbstractFormTest)->run();
