import React from 'react';
import { router } from '@inertiajs/react';
import useRoute from '../../../hooks/useRoute';
import ReactionSummary from './ReactionSummary';

const ReactionBar = ({ targetType, targetId, reactions }) => {
	const { route } = useRoute();
	const availableEmojis = ['👍', '❤️', '😂', '🎉', '👀'];
	const reactionRoute = `forum.${targetType}.reactions`;
	const toggleReaction = emoji => {
		const existingReaction = reactions.find(reaction => reaction.emoji === emoji && reaction.reacted);
		const url = route(`${reactionRoute}.${existingReaction ? 'destroy' : 'store'}`, {
			[targetType === 'topics' ? 'forum_topic' : 'forum_reply']: targetId,
		});

		if (existingReaction) {
			router.delete(url, { data: { emoji }, preserveScroll: true });
		} else {
			router.post(url, { emoji }, { preserveScroll: true });
		}
	};

	return <ReactionSummary reactions={reactions} availableEmojis={availableEmojis} onReaction={toggleReaction} />;
};

export default ReactionBar;
