import React from 'react';
import { act, fireEvent, render } from '@testing-library/react';
import { usePage } from '@inertiajs/react';
import { vi } from 'vitest';
import { loaded, start } from 'tone';
import PitchButton from './PitchButton';

vi.mock('tone', () => ({
	loaded: vi.fn(),
	start: vi.fn(),
}));

	describe('PitchButton', () => {
	beforeEach(() => {
		vi.useFakeTimers();
		usePage.mockReturnValue({ props: { pitchChargeEnabled: true } });
	});

	afterEach(() => {
		vi.useRealTimers();
		vi.clearAllMocks();
	});

	it('waits for a full charge before starting and releasing the note', async () => {
		const calls = [];
		start.mockImplementation(() => {
			calls.push('start');
			return Promise.resolve();
		});
		loaded.mockImplementation(() => {
			calls.push('loaded');
			return Promise.resolve();
		});
		const instrument = { instrument: { triggerAttack: vi.fn(), triggerRelease: vi.fn() } };
		const { getByRole } = render(<PitchButton instrument={instrument} note="C" />);
		const button = getByRole('button');

		fireEvent.mouseDown(button);

		expect(start).not.toHaveBeenCalled();

		await act(async () => {
			await vi.advanceTimersByTimeAsync(599);
		});

		expect(start).not.toHaveBeenCalled();

		await act(async () => {
			await vi.advanceTimersByTimeAsync(1);
		});

		expect(start).toHaveBeenCalledOnce();
		expect(loaded).toHaveBeenCalledOnce();
		expect(calls).toEqual(['start', 'loaded']);
		expect(instrument.instrument.triggerAttack).toHaveBeenCalledWith('C4');

		fireEvent.mouseUp(button);

		expect(instrument.instrument.triggerRelease).toHaveBeenCalledOnce();
	});

	it('plays immediately without a charge when the feature flag is disabled', async () => {
		usePage.mockReturnValue({ props: { pitchChargeEnabled: false } });
		const instrument = { instrument: { triggerAttack: vi.fn(), triggerRelease: vi.fn() } };
		const { getByRole } = render(<PitchButton instrument={instrument} note="F" />);
		const button = getByRole('button');

		fireEvent.mouseDown(button);

		expect(start).toHaveBeenCalledOnce();
		expect(vi.getTimerCount()).toBe(0);

		await act(async () => {
			await Promise.resolve();
			await Promise.resolve();
		});

		expect(loaded).toHaveBeenCalledOnce();
		expect(instrument.instrument.triggerAttack).toHaveBeenCalledWith('F4');
		expect(button.querySelector('svg')).toBeNull();

		fireEvent.mouseUp(button);

		expect(instrument.instrument.triggerRelease).toHaveBeenCalledOnce();
	});

	it('does not play when released before the charge completes', async () => {
		const instrument = { instrument: { triggerAttack: vi.fn(), triggerRelease: vi.fn() } };
		const { getByRole } = render(<PitchButton instrument={instrument} note="D" />);
		const button = getByRole('button');

		fireEvent.touchStart(button);

		await act(async () => {
			await vi.advanceTimersByTimeAsync(500);
		});

		fireEvent.touchEnd(button);

		await act(async () => {
			await vi.advanceTimersByTimeAsync(1000);
		});

		expect(start).not.toHaveBeenCalled();
		expect(loaded).not.toHaveBeenCalled();
		expect(instrument.instrument.triggerAttack).not.toHaveBeenCalled();
		expect(instrument.instrument.triggerRelease).not.toHaveBeenCalled();
	});

	it('does not play if released while Tone is loading after charge', async () => {
		let finishLoading;
		loaded.mockImplementation(() => new Promise((resolve) => {
			finishLoading = resolve;
		}));
		const instrument = { instrument: { triggerAttack: vi.fn(), triggerRelease: vi.fn() } };
		const { getByRole } = render(<PitchButton instrument={instrument} note="E" />);
		const button = getByRole('button');

		fireEvent.mouseDown(button);

		await act(async () => {
			await vi.advanceTimersByTimeAsync(1000);
		});

		fireEvent.mouseUp(button);

		await act(async () => {
			finishLoading();
			await Promise.resolve();
		});

		expect(instrument.instrument.triggerAttack).not.toHaveBeenCalled();
		expect(instrument.instrument.triggerRelease).not.toHaveBeenCalled();
	});
});