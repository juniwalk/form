<?php declare(strict_types=1);

/**
 * @copyright Martin Procházka (c) 2026
 * @license   MIT License
 */

namespace JuniWalk\Tests\Cases\Controls;

require __DIR__ . '/../../bootstrap.php';

use InvalidArgumentException;
use JuniWalk\Form\Controls\CheckboxListEnum;
use JuniWalk\Form\Controls\RadioListEnum;
use JuniWalk\Form\Controls\SelectBoxEnum;
use JuniWalk\Utils\Enums\Interfaces\LabeledEnum;
use JuniWalk\Utils\Enums\Traits\Labeled;
use stdClass;
use Tester\Assert;
use Tester\TestCase;

enum TestRole: string implements LabeledEnum
{
	use Labeled;

	case Client = 'client';
	case Admin = 'admin';
}


class EnumControlsTest extends TestCase
{
	public function testSelectBoxConvertsValuesToEnumCases(): void
	{
		$control = (new SelectBoxEnum)->setEnumType(TestRole::class);
		$control->setItems(TestRole::cases());
		$control->setValue('admin');

		Assert::same(TestRole::Admin, $control->getValue());
		Assert::same($control, $control->setDisabled([TestRole::Admin]));
		Assert::true($control->isDisabled('admin'));
	}


	public function testRadioListConvertsValuesAndTracksActiveCase(): void
	{
		$control = (new RadioListEnum)->setEnumType(TestRole::class);
		$control->setItems(TestRole::cases());
		$control->setValue('client');

		Assert::same(TestRole::Client, $control->getValue());
		Assert::true($control->isActive(TestRole::Client));
		Assert::false($control->isActive(TestRole::Admin));
		Assert::same(['client' => TestRole::Client, 'admin' => TestRole::Admin], $control->getCases());
	}


	public function testCheckboxListConvertsSelectionsToEnumCases(): void
	{
		$control = (new CheckboxListEnum)->setEnumType(TestRole::class);
		$control->setItems(TestRole::cases());
		$control->setValue(['client', 'admin']);

		Assert::same([TestRole::Client, TestRole::Admin], $control->getValue());
		Assert::true($control->isActive(TestRole::Admin));
		Assert::same(['client' => TestRole::Client, 'admin' => TestRole::Admin], $control->getCases());
	}


	public function testRejectsTypesThatAreNotLabeledEnums(): void
	{
		Assert::exception(
			fn() => (new SelectBoxEnum)->setEnumType(stdClass::class),
			InvalidArgumentException::class,
		);
	}
}

(new EnumControlsTest)->run();
