import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { vi } from 'vitest';
import AttendanceTableMobile from './AttendanceTableMobile';

const { attendanceAction } = vi.hoisted(() => ({ attendanceAction: vi.fn() }));

vi.mock('../../../hooks/useRoute', () => ({ default: () => ({ route: () => '/singers/7' }) }));
vi.mock('../../../components/Pagination', () => ({ default: () => null }));
vi.mock('../../../components/Badge', () => ({ default: () => null }));
vi.mock('../../../components/VoicePartTag', () => ({ default: () => null }));
vi.mock('../../../components/Event/AttendanceRecord', async () => {
	const React = await vi.importActual('react');

	return {
		default: () =>
			React.createElement('button', { type: 'button', onClick: attendanceAction }, 'Update attendance'),
	};
});

const singer = {
	id: 7,
	user: { avatar_url: '/avatar.png', name: 'Rita Singer' },
	enrolments: [],
	attendance: { response: 'present', absent_reason: '' },
};

describe('AttendanceTableMobile', () => {
	beforeEach(() => {
		vi.useFakeTimers();
		attendanceAction.mockClear();
	});

	afterEach(() => {
		vi.useRealTimers();
	});

	const renderRoster = toggleSelection =>
		render(
			<AttendanceTableMobile
				singers={[singer]}
				pagination={{}}
				showEnsemble={false}
				event={42}
				bulkEdit={{
					isAllowed: true,
					isActiveMobile: false,
					selectedIds: [],
					toggleSelection,
				}}
			/>
		);

	it('selects the singer on long touch and suppresses singer navigation', () => {
		const toggleSelection = vi.fn();
		renderRoster(toggleSelection);

		const link = screen.getByRole('link', { name: 'Rita Singer' });
		link.dispatchEvent(new Event('touchstart', { bubbles: true, cancelable: true }));

		act(() => {
			vi.advanceTimersByTime(600);
		});

		link.dispatchEvent(new Event('touchend', { bubbles: true, cancelable: true }));
		const clickEvent = new MouseEvent('click', { bubbles: true, cancelable: true });
		link.dispatchEvent(clickEvent);

		expect(toggleSelection).toHaveBeenCalledWith(singer.id);
		expect(clickEvent.defaultPrevented).toBe(true);
	});

	it('keeps normal singer navigation and attendance actions available', () => {
		const toggleSelection = vi.fn();
		renderRoster(toggleSelection);

		const link = screen.getByRole('link', { name: 'Rita Singer' });
		link.dispatchEvent(new Event('touchstart', { bubbles: true, cancelable: true }));
		link.dispatchEvent(new Event('touchend', { bubbles: true, cancelable: true }));
		const clickEvent = new MouseEvent('click', { bubbles: true, cancelable: true });
		link.dispatchEvent(clickEvent);

		expect(link.getAttribute('href')).toBe('/singers/7');
		expect(clickEvent.defaultPrevented).toBe(false);
		expect(toggleSelection).not.toHaveBeenCalled();

		fireEvent.click(screen.getByRole('button', { name: 'Update attendance' }));
		expect(attendanceAction).toHaveBeenCalledTimes(1);
	});
});
