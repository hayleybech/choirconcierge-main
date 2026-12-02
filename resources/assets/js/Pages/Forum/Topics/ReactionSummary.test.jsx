import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import ReactionSummary from './ReactionSummary';

vi.mock('../../../hooks/useRoute', () => ({
	default: () => ({ route: (name, params) => `/${name}/${params.singer}` }),
}));

describe('ReactionSummary', () => {
	it('shows reactor names and profile pictures on hover', () => {
		const reactors = [
			{ id: 1, name: 'Alex Singer', avatar_url: '/alex.jpg' },
			{ id: 2, name: 'Bailey Singer', avatar_url: '/bailey.jpg' },
		];
		render(<ReactionSummary reactions={[{ emoji: '🎉', count: 2, reactors }]} />);
		const reaction = screen.getByRole('button', { name: '🎉 reaction, 2, by Alex Singer, Bailey Singer' });

		fireEvent.mouseEnter(reaction);

		const tooltip = screen.getByRole('tooltip');
		expect(tooltip.querySelector('a[href="/singers.show/1"]')?.textContent).toBe('Alex Singer');
		expect(tooltip.querySelector('a[href="/singers.show/2"]')?.textContent).toBe('Bailey Singer');
		expect([...tooltip.querySelectorAll('img')].map(image => image.getAttribute('src'))).toEqual([
			'/alex.jpg',
			'/bailey.jpg',
		]);
	});

	it('does not show a tooltip for an emoji that no one has reacted with', () => {
		render(<ReactionSummary availableEmojis={['👍']} onReaction={vi.fn()} />);

		fireEvent.mouseEnter(screen.getByRole('button', { name: '👍 reaction' }));

		expect(screen.queryByRole('tooltip')).toBeNull();
	});
});
