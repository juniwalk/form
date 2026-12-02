<?php declare(strict_types=1);

/**
 * @copyright Martin Procházka (c) 2026
 * @license   MIT License
 */

namespace JuniWalk\Tests\Cases\DI;

require __DIR__ . '/../../bootstrap.php';

use JuniWalk\Form\Controls\CheckboxListEnum;
use JuniWalk\Form\Controls\DateTimePicker;
use JuniWalk\Form\Controls\PhoneNumber;
use JuniWalk\Form\Controls\RadioListEnum;
use JuniWalk\Form\Controls\SelectBoxEnum;
use JuniWalk\Form\DI\ControlFactory;
use JuniWalk\Utils\Enums\Interfaces\LabeledEnum;
use JuniWalk\Utils\Enums\Traits\Labeled;
use Nette\Forms\Form;
use Tester\Assert;
use Tester\TestCase;

enum TestRole: string implements LabeledEnum
{
	use Labeled;

	case Client = 'client';
	case Admin = 'admin';
}


class ControlFactoryTest extends TestCase
{
	public function testRegistersCustomFormControls(): void
	{
		ControlFactory::registerControls();
		$form = new Form;

		Assert::type(DateTimePicker::class, ControlFactory::addDateTime($form, 'date'));
		Assert::type(PhoneNumber::class, $form->addPhoneNumber('phone'));
		Assert::type(SelectBoxEnum::class, $form->addSelectEnum('role', TestRole::class));
		Assert::type(RadioListEnum::class, $form->addRadioEnum('radioRole', TestRole::class));
		Assert::type(CheckboxListEnum::class, $form->addCheckboxEnum('checkboxRole', TestRole::class));
	}
}

(new ControlFactoryTest)->run();
