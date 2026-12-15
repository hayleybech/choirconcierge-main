import React from 'react';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { vi } from 'vitest';
import SingerSelect from './SingerSelect';

vi.mock('react-select/async', () => ({
	default: props => (
		<div
			data-testid="async-select"
			data-value-prop={String(Object.prototype.hasOwnProperty.call(props, 'value'))}
			data-value={props.value?.value ?? ''}
			data-default-value={props.defaultValue?.value ?? ''}
			data-placeholder={props.placeholder ?? ''}
			data-empty-options-message={props.noOptionsMessage?.({ inputValue: '' }) ?? ''}
			data-typed-options-message={props.noOptionsMessage?.({ inputValue: 'Avery' }) ?? ''}
			data-toolbar-menu-width={props.styles?.menu?.({}, {})?.width ?? ''}
			data-toolbar-menu-min-width={props.styles?.menu?.({}, {})?.minWidth ?? ''}
			data-toolbar-value-container-display={props.styles?.valueContainer?.({}, {})?.display ?? ''}
			data-toolbar-control-height={props.styles?.control?.({}, { hasValue: false, isFocused: false })?.height ?? ''}
			data-toolbar-placeholder-font-size={props.styles?.placeholder?.({}, {})?.fontSize ?? ''}
			data-toolbar-placeholder-color={props.styles?.placeholder?.({}, {})?.color ?? ''}
			data-toolbar-clear-indicator-padding={props.styles?.clearIndicator?.({}, {})?.padding ?? ''}
			data-toolbar-dropdown-indicator-padding={props.styles?.dropdownIndicator?.({}, {})?.padding ?? ''}
			data-toolbar-has-clear-indicator={String(Boolean(props.components?.ClearIndicator))}
			data-toolbar-has-dropdown-indicator={String(Boolean(props.components?.DropdownIndicator))}
		/>
	),
}));

vi.mock('../../hooks/useRoute', () => ({
	default: () => ({ route: name => name }),
}));

it('keeps the default value uncontrolled unless a value prop is provided', () => {
	const singer = { value: 42, name: 'Avery Singer' };
	const { rerender } = render(<SingerSelect defaultValue={singer} updateFn={vi.fn()} />);

	expect(screen.getByTestId('async-select')).toHaveAttribute('data-value-prop', 'false');
	expect(screen.getByTestId('async-select')).toHaveAttribute('data-default-value', '42');

	rerender(<SingerSelect value={singer} updateFn={vi.fn()} />);

	expect(screen.getByTestId('async-select')).toHaveAttribute('data-value-prop', 'true');
	expect(screen.getByTestId('async-select')).toHaveAttribute('data-value', '42');
});

it('matches standard filter pill sizing, text, and indicators in toolbar mode', () => {
	render(<SingerSelect toolbarPill prefixLabel="Author:" updateFn={vi.fn()} />);
	const select = screen.getByTestId('async-select');

	expect(select).toHaveAttribute('data-toolbar-value-container-display', 'flex');
	expect(select).toHaveAttribute('data-toolbar-control-height', '32px');
	expect(select).toHaveAttribute('data-placeholder', 'Any Author');
	expect(select).toHaveAttribute('data-toolbar-placeholder-font-size', '0.75rem');
	expect(select).toHaveAttribute('data-toolbar-placeholder-color', '#4b5563');
	expect(select).toHaveAttribute('data-toolbar-clear-indicator-padding', '0 4px');
	expect(select).toHaveAttribute('data-toolbar-dropdown-indicator-padding', '0 4px');
	expect(select).toHaveAttribute('data-toolbar-has-clear-indicator', 'true');
	expect(select).toHaveAttribute('data-toolbar-has-dropdown-indicator', 'true');
	expect(select).toHaveAttribute('data-toolbar-menu-width', 'max-content');
	expect(select).toHaveAttribute('data-toolbar-menu-min-width', '320px');
});

it('forwards custom empty-options messages to the async select', () => {
	const noOptionsMessage = ({ inputValue }) => (inputValue ? 'No options' : 'Start typing...');
	render(<SingerSelect noOptionsMessage={noOptionsMessage} updateFn={vi.fn()} />);

	expect(screen.getByTestId('async-select')).toHaveAttribute('data-empty-options-message', 'Start typing...');
	expect(screen.getByTestId('async-select')).toHaveAttribute('data-typed-options-message', 'No options');
});