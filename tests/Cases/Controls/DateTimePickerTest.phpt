<?php declare(strict_types=1);

/**
 * @copyright Martin Procházka (c) 2026
 * @license   MIT License
 */

namespace JuniWalk\Tests\Cases\Controls;

require __DIR__ . '/../../bootstrap.php';

use DateTimeImmutable;
use JuniWalk\Form\Controls\DateTimePicker;
use Nette\Forms\Form;
use Tester\Assert;
use Tester\TestCase;

class DateTimePickerTest extends TestCase
{
	public function testFormatsDateTimeValues(): void
	{
		$picker = new DateTimePicker;
		Assert::same('Y-m-d H:i:s', $picker->getFormat());

		$picker->setFormat('d/m/Y H:i');
		Assert::same($picker, $picker->setValue(new DateTimeImmutable('2025-03-04 15:06:00')));
		Assert::same('2025-03-04 15:06', $picker->getValue()?->format('Y-m-d H:i'));

		$form = new Form;
		$form->addComponent($picker, 'date');
		Assert::same('04/03/2025 15:06', (string) $picker->getControl()->value);
	}


	public function testParsesStringsAndHandlesEmptyOrInvalidValues(): void
	{
		$picker = (new DateTimePicker)->setFormat('d/m/Y');
		$picker->setValue('04/03/2025');
		Assert::same('2025-03-04', $picker->getValue()?->format('Y-m-d'));

		$picker->setValue(null);
		Assert::null($picker->getValue());

		$picker->setValue('not a date');
		Assert::null($picker->getValue());
	}
}

(new DateTimePickerTest)->run();
