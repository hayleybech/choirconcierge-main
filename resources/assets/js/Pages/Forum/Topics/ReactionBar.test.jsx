import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { router } from '@inertiajs/react';
import ReactionBar from './ReactionBar';

vi.mock('@inertiajs/react', () => ({
	router: { delete: vi.fn(), post: vi.fn() },
}));

vi.mock('../../../hooks/useRoute', () => ({
	default: () => ({ route: (name, params) => `${name}${params?.reaction ? `/${params.reaction}` : ''}` }),
}));

vi.mock('./ReactionSummary', () => ({
	default: ({ availableEmojis, onReaction }) => (
		<div>
			{availableEmojis.map(emoji => (
				<button key={emoji} onClick={() => onReaction(emoji)}>
					{emoji}
				</button>
			))}
		</div>
	),
}));

describe('ReactionBar', () => {
	it('stores a topic reaction through the shared reactions resource', () => {
		render(<ReactionBar targetType="topics" targetId={11} reactions={[]} />);

		fireEvent.click(screen.getByRole('button', { name: '👍' }));

		expect(router.post).toHaveBeenCalledWith(
			'forum.reactions.store',
			{ target_type: 'topic', target_id: 11, emoji: '👍' },
			{ preserveScroll: true }
		);
	});

	it('destroys a reply reaction by its record ID', () => {
		render(
			<ReactionBar
				targetType="replies"
				targetId={21}
				reactions={[{ emoji: '❤️', reacted: true, reaction_id: 42 }]}
			/>
		);

		fireEvent.click(screen.getByRole('button', { name: '❤️' }));

		expect(router.delete).toHaveBeenCalledWith('forum.reactions.destroy/42', { preserveScroll: true });
	});
});