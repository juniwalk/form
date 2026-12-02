<?php declare(strict_types=1);

/**
 * @copyright Martin Procházka (c) 2026
 * @license   MIT License
 */

namespace JuniWalk\Tests\Cases\Controls;

require __DIR__ . '/../../bootstrap.php';

use JuniWalk\Form\Controls\PhoneNumber;
use Nette\Forms\Form;
use Tester\Assert;
use Tester\TestCase;

class PhoneNumberTest extends TestCase
{
	public function testFormatsAndSanitizesPhoneValues(): void
	{
		$control = new PhoneNumber('Phone');
		$form = new Form;
		$form->addComponent($control, 'phone');
		Assert::same('tel', $control->getControl()->type);

		$control->setValue('+420 123 456 789');
		Assert::same('+420 123 456 789', $control->getControl()->value);
		Assert::same('+420123456789', $control->getValue());
	}


	public function testEmptyValueIsNull(): void
	{
		$control = new PhoneNumber;
		$control->setValue('');

		Assert::null($control->getValue());
	}
}

(new PhoneNumberTest)->run();
