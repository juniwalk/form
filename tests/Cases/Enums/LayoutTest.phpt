<?php declare(strict_types=1);

/**
 * @copyright Martin Procházka (c) 2026
 * @license   MIT License
 */

namespace JuniWalk\Tests\Cases\Enums;

require __DIR__ . '/../../bootstrap.php';

use JuniWalk\Form\Enums\Layout;
use Tester\Assert;
use Tester\TestCase;
use ValueError;

class LayoutTest extends TestCase
{
	public function testLabelsAndTemplatePaths(): void
	{
		foreach (Layout::cases() as $layout) {
			Assert::same($layout->value, $layout->label());
			Assert::same('/templates/@layout-'.$layout->value.'.latte', $layout->path(''));
		}
	}


	public function testInvalidLayoutValue(): void
	{
		Assert::exception(
			fn() => Layout::make('invalid'),
			ValueError::class,
		);
	}
}

(new LayoutTest)->run();
