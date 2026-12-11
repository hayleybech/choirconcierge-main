import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { vi } from 'vitest';
import Edit from './Edit';

vi.mock('@inertiajs/react', async () => {
	const React = await vi.importActual('react');

	return {
		usePage: vi.fn(() => ({ props: {} })),
		useForm: vi.fn(data => ({ data, setData: vi.fn(), post: vi.fn(), processing: false, errors: {} })),
		Head: ({ children }) => React.createElement(React.Fragment, null, children),
		Link: React.forwardRef(({ children, ...props }, ref) => React.createElement('a', { ref, ...props }, children)),
	};
});

vi.mock('../../hooks/useRoute', () => ({ default: () => ({ route: () => '' }) }));

const setScrollDimensions = (element, { clientWidth, scrollWidth }) => {
	Object.defineProperties(element, {
		clientWidth: { configurable: true, value: clientWidth },
		scrollWidth: { configurable: true, value: scrollWidth },
	});
};

describe('Tenant settings tabs', () => {
	it('shows a forward scroll control when the organisation settings tabs overflow', () => {
		render(
			<Edit
				organisation={{
					id: 1,
					name: 'Choir',
					primary_domain: 'choir',
					timezone: 'UTC',
					logo_url: null,
					billing_status: { onTrial: false },
					domains: [],
					ensembles: [],
				}}
				centralDomain="example.test"
				timezones={[]}
				setSidebarOpen={vi.fn()}
			/>
		);

		const tabList = screen.getByRole('tablist', { name: 'Organisation settings tabs' });
		setScrollDimensions(tabList, { clientWidth: 200, scrollWidth: 400 });
		fireEvent.resize(window);

		expect(screen.getByRole('button', { name: 'Scroll tabs to the right' })).toBeTruthy();
	});
});