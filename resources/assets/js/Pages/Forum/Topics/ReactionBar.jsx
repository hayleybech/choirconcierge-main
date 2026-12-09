import React, { Fragment } from 'react';
import { Popover, Transition } from '@headlessui/react';
import { router } from '@inertiajs/react';
import Button from '../../../components/inputs/ButtonV2';
import Icon from '../../../components/Icon';
import useRoute from '../../../hooks/useRoute';
import ReactionSummary, { reactionButtonClassName } from './ReactionSummary';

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

	return (
		<div className="flex items-center gap-1">
			<ReactionSummary reactions={reactions} onReaction={toggleReaction} compact />
			<Popover className="relative">
				{({ open }) => (
					<>
						<Popover.Button
							as={Button}
							type="button"
							aria-label="React"
							size="xs"
							intent="secondary"
							weight="clear"
							className={reactionButtonClassName}
						>
							<Icon icon="smile" type="regular" className="text-base" />
						</Popover.Button>
						<Transition
							as={Fragment}
							show={open}
							enter="transition ease-out duration-100"
							enterFrom="opacity-0 scale-95"
							enterTo="opacity-100 scale-100"
							leave="transition ease-in duration-75"
							leaveFrom="opacity-100 scale-100"
							leaveTo="opacity-0 scale-95"
						>
							<Popover.Panel className="absolute left-0 top-full z-30 mt-2 grid w-max grid-cols-5 gap-1 rounded-md border border-gray-200 bg-white p-2 shadow-lg">
								{availableEmojis.map(emoji => (
									<Popover.Button
										as={Button}
										key={emoji}
										type="button"
										aria-label={`Add reaction ${emoji}`}
										intent="secondary"
										weight="clear"
										size="sm"
										className="h-8 w-8 rounded-full p-0 text-lg"
										onClick={() => toggleReaction(emoji)}
									>
										{emoji}
									</Popover.Button>
								))}
							</Popover.Panel>
						</Transition>
					</>
				)}
			</Popover>
		</div>
	);
};

export default ReactionBar;
