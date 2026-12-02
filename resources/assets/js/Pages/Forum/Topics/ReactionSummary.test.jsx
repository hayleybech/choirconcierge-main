import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import ReactionSummary from './ReactionSummary';

vi.mock('../../../components/inputs/ButtonV2', () => ({
	default: ({ children, intent, weight, size, ...props }) => (
		<button data-intent={intent} data-weight={weight} data-size={size} {...props}>
			{children}
		</button>
	),
}));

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

		const reactionButton = screen.getByRole('button', { name: '👍 reaction' });

		expect(reactionButton.getAttribute('data-intent')).toBe('secondary');
		expect(reactionButton.getAttribute('data-weight')).toBe('outline');
		expect(reactionButton.getAttribute('aria-pressed')).toBe('false');
		fireEvent.mouseEnter(reactionButton);

		expect(screen.queryByRole('tooltip')).toBeNull();
	});

	it('marks a reacted emoji as selected and toggles it on click', () => {
		const onReaction = vi.fn();
		render(
			<ReactionSummary
				reactions={[{ emoji: '👍', count: 1, reacted: true }]}
				availableEmojis={['👍']}
				onReaction={onReaction}
			/>
		);

		const reactionButton = screen.getByRole('button', { name: '👍 reaction' });

		expect(reactionButton.getAttribute('data-intent')).toBe('selected');
		expect(reactionButton.getAttribute('aria-pressed')).toBe('true');
		fireEvent.click(reactionButton);
		expect(onReaction).toHaveBeenCalledWith('👍');
	});
});
