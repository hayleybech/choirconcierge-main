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
vi.mock('../../../components/Icon', () => ({ default: ({ icon }) => <i data-icon={icon} /> }));

describe('ReactionBar', () => {
	it('stores a topic reaction through the shared reactions resource', () => {
		render(<ReactionBar targetType="topics" targetId={11} reactions={[]} />);

		const reactButton = screen.getByRole('button', { name: 'React' });
		expect(reactButton.querySelector('[data-icon="smile"]')).toBeTruthy();
		expect(reactButton.className).toContain('h-[22px]');
		expect(reactButton.className).toContain('min-w-[37px]');
		expect(reactButton.className).toContain('rounded-full');
		expect(screen.queryByRole('button', { name: 'Add reaction 👍' })).toBeNull();
		fireEvent.click(reactButton);

		const reactionOptions = screen.getAllByRole('button', { name: /^Add reaction / });
		expect(reactionOptions).toHaveLength(5);
		expect(reactionOptions[0].parentElement.className).toContain('grid-cols-5');

		['👍', '❤️', '😂', '🎉', '👀'].forEach((emoji, index) => {
			if (index > 0) {
				fireEvent.click(reactButton);
			}

			fireEvent.click(screen.getByRole('button', { name: `Add reaction ${emoji}` }));
			expect(router.post).toHaveBeenLastCalledWith(
				'forum.reactions.store',
				{ target_type: 'topic', target_id: 11, emoji },
				{ preserveScroll: true }
			);
		});
	});

	it('destroys a reply reaction by its record ID', () => {
		render(
			<ReactionBar
				targetType="replies"
				targetId={21}
				reactions={[
					{ emoji: '❤️', count: 1, reacted: true, reaction_id: 42 },
					{ emoji: '👍', count: 1, reacted: false },
				]}
			/>
		);

		const reactButton = screen.getByRole('button', { name: 'React' });
		const reactionButton = screen.getByRole('button', { name: '👍 reaction' });
		expect(reactButton.className).toContain('h-[22px]');
		expect(reactButton.className).toContain('min-w-[37px]');
		expect(reactButton.className).toContain('rounded-full');
		expect(reactionButton.className).toContain('rounded-full');
		fireEvent.click(screen.getByRole('button', { name: '❤️ reaction' }));

		expect(router.delete).toHaveBeenCalledWith('forum.reactions.destroy/42', { preserveScroll: true });
	});
});
