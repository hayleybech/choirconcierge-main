import React from 'react';
import Tooltip from '../../../components/Tooltip';
import Button from '../../../components/inputs/ButtonV2';
import MemberLink from '../MemberLink';

export const reactionButtonClassName = 'h-[22px] min-w-[37px] rounded-full';

const ReactionSummary = ({ reactions = [], onReaction, compact = false }) => {
	const emojis = [...new Set(reactions.filter(reaction => reaction.count > 0).map(reaction => reaction.emoji))];

	if (emojis.length === 0) {
		return null;
	}

	return (
		<div className={`flex flex-wrap items-center ${compact ? 'gap-1' : 'gap-2'}`} aria-label="Reactions">
			{emojis.map(emoji => {
				const reaction = reactions.find(item => item.emoji === emoji);
				const reactors = reaction?.reactors ?? [];
				const reactorNames = reactors.map(reactor => reactor.name).join(', ');
				const label = `${emoji} reaction${reaction ? `, ${reaction.count}` : ''}${
					reactorNames ? `, by ${reactorNames}` : ''
				}`;
				const tooltipContent = reaction ? (
					<div className="flex flex-col gap-2">
						{reactors.length > 0 ? (
							reactors.map(reactor => (
								<div key={reactor.id} className="flex items-center gap-2 break-words">
									{reactor.avatar_url && (
										<img
											src={reactor.avatar_url}
											alt=""
											className="h-6 w-6 shrink-0 rounded-full object-cover"
										/>
									)}
									<MemberLink
										membershipId={reactor.id}
										className="break-words text-white hover:text-purple-200"
									>
										{reactor.name}
									</MemberLink>
								</div>
							))
						) : (
							<span>No member details available</span>
						)}
					</div>
				) : null;
				const reactionClassName = `inline-flex items-center gap-1 rounded-full border ${
					compact ? 'px-1.5 py-0.5 text-xs' : 'px-2.5 py-1 text-sm'
				} font-medium ${
					reaction?.reacted
						? 'border-purple-300 bg-purple-50 text-purple-800'
						: 'border-gray-200 bg-white text-gray-700'
				}`;
				return (
					<React.Fragment key={emoji}>
						<Tooltip
							content={tooltipContent}
							triggerProps={onReaction ? {} : { 'aria-label': label, 'className': reactionClassName }}
						>
							{onReaction ? (
								<Button
									type="button"
									intent={reaction?.reacted ? 'selected' : 'secondary'}
									weight={reaction?.reacted ? 'outline' : 'clear'}
									size={compact ? 'xs' : 'sm'}
									className={reactionButtonClassName}
									aria-pressed={Boolean(reaction?.reacted)}
									aria-label={`${emoji} reaction`}
									onClick={() => onReaction(emoji)}
								>
									{emoji}
									{reaction && <span>{reaction.count}</span>}
								</Button>
							) : (
								<span aria-hidden="true">
									{emoji}
									{reaction && <span>{reaction.count}</span>}
								</span>
							)}
						</Tooltip>
					</React.Fragment>
				);
			})}
		</div>
	);
};

export default ReactionSummary;
