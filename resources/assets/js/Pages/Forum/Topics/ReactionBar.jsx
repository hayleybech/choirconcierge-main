import React from 'react';
import { router } from '@inertiajs/react';
import useRoute from '../../../hooks/useRoute';
import ReactionSummary from './ReactionSummary';

const ReactionBar = ({ targetType, targetId, reactions }) => {
	const { route } = useRoute();
	const availableEmojis = ['👍', '❤️', '😂', '🎉', '👀'];
	const toggleReaction = emoji => {
		const existingReaction = reactions.find(reaction => reaction.emoji === emoji && reaction.reacted);

		if (existingReaction) {
			router.delete(route('forum.reactions.destroy', { reaction: existingReaction.reaction_id }), {
				preserveScroll: true,
			});
		} else {
			router.post(
				route('forum.reactions.store'),
				{ target_type: targetType === 'topics' ? 'topic' : 'reply', target_id: targetId, emoji },
				{ preserveScroll: true }
			);
		}
	};

	return <ReactionSummary reactions={reactions} availableEmojis={availableEmojis} onReaction={toggleReaction} />;
};

export default ReactionBar;
