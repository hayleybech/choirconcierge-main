import React, { Fragment, useState } from 'react';
import { Menu, Transition } from '@headlessui/react';
import { router } from '@inertiajs/react';
import Badge from '../../../components/Badge';
import Button from '../../../components/inputs/ButtonV2';
import Icon from '../../../components/Icon';
import Prose from '../../../components/Prose';
import Tooltip from '../../../components/Tooltip';
import useRoute from '../../../hooks/useRoute';
import formatFullDateTime from '../formatFullDateTime';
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
			className={`relative pr-5 pl-3 sm:pr-6 sm:pl-3 py-3 sm:py-4 ${
				reply.is_deleted ? 'border-dashed bg-gray-50 opacity-75' : ''
			}`}
		>
			{isEditing ? (
				<ReplyEditor reply={reply} onCancel={() => setIsEditing(false)} />
			) : (
				<>
					{(reply.can_edit || reply.can_remove) && !reply.is_deleted && (
						<Menu as="div" className="absolute right-5 top-2 z-20 md:hidden">
							{({ open }) => (
								<>
									<Menu.Button
										as={Button}
										intent="secondary"
										weight="clear"
										size="xs"
										className="flex size-8 items-center justify-center"
									>
										<span className="sr-only">Open reply actions</span>
										<Icon icon="ellipsis-v" />
									</Menu.Button>
									<Transition
										show={open}
										as={Fragment}
										enter="transition ease-out duration-100"
										enterFrom="opacity-0 scale-95"
										enterTo="opacity-100 scale-100"
										leave="transition ease-in duration-75"
										leaveFrom="opacity-100 scale-100"
										leaveTo="opacity-0 scale-95"
									>
										<Menu.Items className="absolute right-0 top-full mt-1 w-40 origin-top-right overflow-y-auto rounded-md bg-white py-1 shadow-lg ring-1 ring-black/5 focus:outline-none">
											{reply.can_edit && (
												<Menu.Item>
													{({ active }) => (
														<button
															type="button"
															onClick={() => setIsEditing(true)}
															className={`flex w-full items-center px-4 py-2 text-left text-sm text-gray-700 ${
																active ? 'bg-gray-100' : ''
															}`}
														>
															<Icon icon="pencil" mr />
															Edit
														</button>
													)}
												</Menu.Item>
											)}
											{reply.can_remove && (
												<Menu.Item>
													{({ active }) => (
														<button
															type="button"
															onClick={removeReply}
															className={`flex w-full items-center px-4 py-2 text-left text-sm text-red-500 ${
																active ? 'bg-gray-100' : ''
															}`}
														>
															<Icon icon="trash" mr />
															Remove
														</button>
													)}
												</Menu.Item>
											)}
										</Menu.Items>
									</Transition>
								</>
							)}
						</Menu>
					)}
					<div className="flex items-start gap-3">
						<div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-purple-100 text-sm font-semibold text-purple-800 sm:h-8 sm:w-8">
							{reply.author_name?.charAt(0)?.toUpperCase()}
						</div>
						<div className="min-w-0 flex-1 pr-8 md:pr-0">
							<div className="flex flex-wrap items-center gap-x-2 gap-y-1">
								<p className="text-sm font-semibold">
									<MemberLink
										membershipId={reply.author_membership_id}
										className="text-sm font-semibold"
									>
										{reply.author_name}
									</MemberLink>
								</p>
								<Tooltip
									content={formatFullDateTime(reply.created_at)}
									triggerProps={{ className: 'cursor-help border-0 bg-transparent p-0 text-inherit' }}
								>
									<time className="text-xs text-gray-500" dateTime={reply.created_at}>
										{formatRelativeDate(reply.created_at)}
									</time>
								</Tooltip>
								{reply.is_deleted && <Badge colour="bg-gray-200">Removed</Badge>}
							</div>
							<Prose content={reply.body_html} className="mt-3 text-sm text-gray-800" />
						</div>
					</div>
					<div className="mt-3 flex gap-3 flex-row md:items-center md:justify-between">
						{!reply.is_deleted && (
							<div className="ml-11 flex flex-row items-start gap-1 md:gap-2">
								<ReactionBar targetType="replies" targetId={reply.id} reactions={reply.reactions} />
								{onReply && (
									<Button size="sm" weight="clear" onClick={onReply}>
										<Icon icon="reply" /> Reply
									</Button>
								)}
							</div>
						)}
						<div
							className={`ml-auto flex flex-wrap items-center gap-1 ${
								reply.is_deleted ? 'justify-end' : 'justify-start'
							}`}
						>
							{reply.can_edit && !reply.is_deleted && (
								<Button
									size="sm"
									weight="clear"
									className="hidden md:inline-flex"
									onClick={() => setIsEditing(true)}
								>
									<Icon icon="pencil" /> Edit
								</Button>
							)}
							{reply.can_remove && !reply.is_deleted && (
								<Button
									intent="danger"
									size="sm"
									weight="clear"
									className="hidden md:inline-flex"
									onClick={removeReply}
								>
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
