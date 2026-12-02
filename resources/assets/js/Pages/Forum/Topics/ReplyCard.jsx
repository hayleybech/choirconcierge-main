import React, { useState } from 'react';
import { router } from '@inertiajs/react';
import Badge from '../../../components/Badge';
import Button from '../../../components/inputs/ButtonV2';
import Icon from '../../../components/Icon';
import Prose from '../../../components/Prose';
import useRoute from '../../../hooks/useRoute';
import formatRelativeDate from '../formatRelativeDate';
import MemberLink from '../MemberLink';
import ReactionBar from './ReactionBar';
import ReplyEditor from './ReplyEditor';

const ReplyCard = ({ reply, canModerate, onReply }) => {
	const { route } = useRoute();
	const [isEditing, setIsEditing] = useState(false);

	const removeReply = () => {
		if (window.confirm('Remove this reply?')) {
			router.delete(route('forum.replies.destroy', { forum_reply: reply.id }), { preserveScroll: true });
		}
	};

	const restoreReply = () =>
		router.post(route('forum.replies.restoration.store', { forum_reply: reply.id }), {}, { preserveScroll: true });

	return (
		<article
			className={`px-5 sm:px-6 py:2 sm:py-4 ${reply.is_deleted ? 'border-dashed bg-gray-50 opacity-75' : ''}`}
		>
			{isEditing ? (
				<ReplyEditor reply={reply} onCancel={() => setIsEditing(false)} />
			) : (
				<>
					<div className="flex items-start gap-3">
						<div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-purple-100 text-sm font-semibold text-purple-800">
							{reply.author_name?.charAt(0)?.toUpperCase()}
						</div>
						<div className="min-w-0 flex-1">
							<div className="flex flex-wrap items-center gap-x-2 gap-y-1">
								<p className="text-sm font-semibold">
									<MemberLink
										membershipId={reply.author_membership_id}
										className="text-sm font-semibold"
									>
										{reply.author_name}
									</MemberLink>
								</p>
								<time dateTime={reply.created_at} className="text-xs text-gray-500">
									{formatRelativeDate(reply.created_at)}
								</time>
								{reply.is_deleted && <Badge colour="bg-gray-200">Removed</Badge>}
							</div>
							<Prose content={reply.body_html} className="mt-3 text-sm text-gray-800" />
						</div>
					</div>
					<div className="mt-2 flex flex-col gap-3 pt-3 md:flex-row md:items-center md:justify-between">
						{!reply.is_deleted && (
							<ReactionBar targetType="replies" targetId={reply.id} reactions={reply.reactions} />
						)}
						<div className="flex flex-wrap items-center justify-start gap-1">
							{onReply && !reply.is_deleted && (
								<Button size="sm" weight="clear" onClick={onReply}>
									<Icon icon="reply" /> Reply
								</Button>
							)}
							{reply.can_edit && !reply.is_deleted && (
								<Button size="sm" weight="clear" onClick={() => setIsEditing(true)}>
									<Icon icon="pencil" /> Edit
								</Button>
							)}
							{reply.can_edit && !reply.is_deleted && (
								<Button intent="danger" size="sm" weight="clear" onClick={removeReply}>
									<Icon icon="trash" /> Remove
								</Button>
							)}
							{canModerate && reply.is_deleted && reply.can_restore && (
								<Button size="sm" weight="clear" onClick={restoreReply}>
									<Icon icon="undo" /> Restore
								</Button>
							)}
						</div>
					</div>
				</>
			)}
		</article>
	);
};

export default ReplyCard;
