import React from 'react';
import { act, fireEvent, render } from '@testing-library/react';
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
			await vi.advanceTimersByTimeAsync(999);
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