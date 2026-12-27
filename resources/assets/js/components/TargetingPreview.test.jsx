import React from 'react';
import { render, screen } from '@testing-library/react';
import TargetingPreview from './TargetingPreview';

const { axiosPostSpy } = vi.hoisted(() => ({ axiosPostSpy: vi.fn() }));

vi.mock('axios', () => ({
	default: { post: axiosPostSpy },
}));

const defaultProps = {
	className: '',
	description: 'Members matching current targeting selections.',
	previewUrl: '/member-targeting.preview',
	requestData: {},
};

test('shows a loading state while member matches are being updated', () => {
	axiosPostSpy.mockReturnValue(new Promise(() => {}));

	render(<TargetingPreview {...defaultProps} />);

	expect(screen.getByRole('status', { name: 'Updating member targeting preview' })).toBeTruthy();
	expect(screen.getByText('Matching members')).toBeTruthy();
});

test('shows a helpful empty state when no members match', async () => {
	axiosPostSpy.mockResolvedValue({ data: [] });

	render(<TargetingPreview {...defaultProps} />);

	expect(await screen.findByText('No matching members yet')).toBeTruthy();
	expect(screen.getByRole('status', { name: '0 members match' })).toBeTruthy();
	expect(screen.getByText('Try adjusting your targeting selections.')).toBeTruthy();
});
