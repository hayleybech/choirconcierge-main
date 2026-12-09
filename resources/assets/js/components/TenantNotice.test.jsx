import React from 'react';
import { render, screen } from '@testing-library/react';
import TenantNotice from './TenantNotice';

describe('TenantNotice', () => {
	it('renders notice content', () => {
		render(<TenantNotice variant="info">Inline notice</TenantNotice>);

		expect(screen.getByText('Inline notice')).toBeTruthy();
	});
});
