import React, { useState } from 'react';
import { Link, router } from '@inertiajs/react';
import TenantLayout from '../../../Layouts/TenantLayout';
import AppHead from '../../../components/AppHead';
import Badge from '../../../components/Badge';
import Button from '../../../components/inputs/ButtonV2';
import ButtonLink from '../../../components/inputs/ButtonLinkV2';
import Icon from '../../../components/Icon';
import DateTag from '../../../components/DateTag';
import Prose from '../../../components/Prose';
import Tooltip from '../../../components/Tooltip';
import useRoute from '../../../hooks/useRoute';
import ChannelName from '../ChannelName';
import formatFullDateTime from '../formatFullDateTime';
import formatRelativeDate from '../formatRelativeDate';
import MemberLink from '../MemberLink';
import ReactionBar from './ReactionBar';
import ReplyCard from './ReplyCard';
import ReplyComposer from './ReplyComposer';
import {
	PageHeader,
	PageHeaderActions,
	PageHeaderBreadcrumbs,
	PageHeaderContent,
	PageHeaderMeta,
	PageHeaderTitle,
	PageHeaderTitleRow,
	PageMetaSeparator,
} from '../../../components/PageHeader/PageHeader';
import PageTopBar, { PageActionsMenu, PageTopNavigation } from '../../../components/PageTopBar';
import ActionMenuItem from '../../../components/ActionMenu/ActionMenuItem';
import SectionLayout from '../../../components/SectionLayout';
import ChannelOverviewSidebarSection from './ChannelOverviewSidebarSection';
import ChannelMembersSidebarSection from './ChannelMembersSidebarSection';
import TopicAttachable from './TopicAttachable';

const Show = ({
	category,
	topic,
	replies,
	canModerate,
	canReply,
	canManageCategories = false,
	mentionableSingers = [],
	setSidebarOpen,
}) => {
	const { route } = useRoute();
	const [replyTo, setReplyTo] = useState(null);
	const rootReplies = replies.filter(reply => reply.parent_id === null);
	const breadcrumbs = [
		{ name: 'Discussions', url: route('forum.topics.index') },
		...(category.id
			? [
					{
						name: <ChannelName name={category.title} colour={category.colour} />,
						url: route('forum.categories.topics.index', { forum_category: category.id }),
					},
			  ]
			: []),
		{ name: topic.title, url: route('forum.topics.show', { forum_topic: topic.id }) },
	];

	const removeTopic = () => {
		if (window.confirm('Remove this thread?')) {
			router.delete(route('forum.topics.destroy', { forum_topic: topic.id }));
		}
	};

	const restoreTopic = () => router.post(route('forum.topics.restoration.store', { forum_topic: topic.id }));
	const toggleLock = () =>
		topic.is_locked
			? router.delete(route('forum.topics.lock.destroy', { forum_topic: topic.id }))
			: router.put(route('forum.topics.lock.update', { forum_topic: topic.id }));
	const togglePin = () =>
		topic.is_pinned
			? router.delete(route('forum.topics.pin.destroy', { forum_topic: topic.id }))
			: router.put(route('forum.topics.pin.update', { forum_topic: topic.id }));
	const toggleFollow = () =>
		topic.is_following
			? router.delete(
					route('forum.topics.followed.destroy', {
						forum_topic: topic.id,
						forum_topic_follow: topic.follow_id,
					}),
					{ preserveScroll: true }
			  )
			: router.post(
					route('forum.topics.followed.store', { forum_topic: topic.id }),
					{},
					{ preserveScroll: true }
			  );
	const actions = [
		...(topic.can_edit && !topic.is_deleted
			? [
					{
						label: 'Edit',
						icon: 'pencil',
						intent: 'secondary',
						url: route('forum.topics.edit', { forum_topic: topic.id }),
					},
			  ]
			: []),
		...(topic.can_edit && !topic.is_deleted
			? [{ label: 'Remove', icon: 'trash', intent: 'danger', weight: 'clear', onClick: removeTopic }]
			: []),
		...(canModerate && !topic.is_deleted
			? [
					{
						label: topic.is_locked ? 'Unlock' : 'Lock',
						icon: topic.is_locked ? 'lock-open' : 'lock',
						intent: topic.is_locked ? 'primary' : 'secondary',
						weight: 'clear',
						onClick: toggleLock,
					},
					{
						label: topic.is_pinned ? 'Unpin' : 'Pin',
						icon: 'thumbtack',
						iconType: topic.is_pinned ? 'solid' : 'light',
						intent: topic.is_pinned ? 'primary' : 'secondary',
						weight: 'clear',
						onClick: togglePin,
					},
			  ]
			: []),
		...(canModerate && topic.is_deleted ? [{ label: 'Restore thread', icon: 'undo', onClick: restoreTopic }] : []),
	];

	return (
		<>
			<AppHead title={topic.title} />
			<PageTopBar setSidebarOpen={setSidebarOpen}>
				<PageTopNavigation title="Discussions" breadcrumbs={breadcrumbs}>
					<PageActionsMenu>
						{actions.map(action => (
							<ActionMenuItem
								key={action.label}
								url={action.url}
								onClick={action.onClick}
								method={action.method}
								intent={action.intent}
							>
								<Icon icon={action.icon} type={action.iconType} mr />
								{action.label}
							</ActionMenuItem>
						))}
					</PageActionsMenu>
				</PageTopNavigation>
			</PageTopBar>
			<PageHeader>
				<div className="w-full">
					<PageHeaderContent>
						<PageHeaderBreadcrumbs breadcrumbs={breadcrumbs} />
						<PageHeaderTitleRow>
							<PageHeaderTitle>
								<span className="flex min-w-0 items-center gap-2">
									{topic.is_pinned && (
										<span aria-hidden="true" className="shrink-0 text-purple-700">
											<Icon icon="thumbtack" />
										</span>
									)}
									<span className="min-w-0">{topic.title}</span>
									{topic.is_locked && <Badge colour="bg-amber-100 text-amber-800">Locked</Badge>}
									{topic.is_deleted && <Badge colour="bg-red-100 text-red-800">Removed</Badge>}
								</span>
							</PageHeaderTitle>

							<PageHeaderActions>
								{actions.map(action => (
									<Button
										key={action.label}
										href={action.url}
										onClick={action.onClick}
										method={action.method}
										size="md"
										intent={action.intent ?? 'primary'}
										weight={action.weight ?? 'solid'}
									>
										<Icon icon={action.icon} type={action.iconType} mr />
										{action.label}
									</Button>
								))}
							</PageHeaderActions>
						</PageHeaderTitleRow>
						<PageHeaderMeta>
							<div className="inline-flex flex-wrap items-center gap-2">
								<div className="flex items-center gap-2 flex-wrap">
									{topic.author_avatar_url && (
										<img
											src={topic.author_avatar_url}
											alt=""
											className="h-6 w-6 rounded-full object-cover"
										/>
									)}
									<MemberLink membershipId={topic.author_membership_id}>
										{topic.author_name}
									</MemberLink>
									{category.id && category.title && (
										<>
											<span aria-hidden="true">
												<Icon
													icon="chevron-right"
													size="text-[10px]"
													className="text-gray-400"
												/>
											</span>
											<Link
												href={route('forum.categories.topics.index', {
													forum_category: category.id,
												})}
											>
												<ChannelName name={category.title} colour={category.colour} />
											</Link>
										</>
									)}
								</div>
								{topic.attachable && (
									<div className="flex items-center gap-2">
										<PageMetaSeparator />
										<div className="flex items-center gap-1">
											<Icon icon="link" />
											<TopicAttachable
												attachable={topic.attachable}
												linked
												className="text-purple-700 hover:text-purple-900"
											/>
										</div>
										{topic.attachable.type === 'event' && topic.attachable.start_date && (
											<DateTag
												date={topic.attachable.start_date}
												label=""
												className="inline-flex items-center"
											/>
										)}
									</div>
								)}
								<PageMetaSeparator />
								<Tooltip
									content={formatFullDateTime(topic.created_at)}
									triggerProps={{ className: 'cursor-help border-0 bg-transparent p-0 text-inherit' }}
								>
									<time dateTime={topic.created_at}>{formatRelativeDate(topic.created_at)}</time>
								</Tooltip>
								<PageMetaSeparator />
								<Badge colour="bg-gray-200">
									{replies.filter(reply => !reply.is_deleted).length} Replies
								</Badge>
							</div>
						</PageHeaderMeta>
						<Prose content={topic.body_html} className="mt-4 text-base text-gray-800" />
						{!topic.is_deleted && (
							<div className="mt-4 flex flex-wrap items-center gap-3">
								<ReactionBar targetType="topics" targetId={topic.id} reactions={topic.reactions} />
								<Button
									aria-label={topic.is_following ? 'Unsubscribe from thread' : 'Subscribe to thread'}
									aria-pressed={Boolean(topic.is_following)}
									onClick={toggleFollow}
									size="sm"
									intent={topic.is_following ? 'selected' : 'secondary'}
									weight="clear"
								>
									<Icon icon="bell" type={topic.is_following ? 'solid' : 'light'} />
									{topic.is_following ? 'Unsubscribe' : 'Subscribe'}
								</Button>
							</div>
						)}
					</PageHeaderContent>
				</div>
			</PageHeader>

			<main className="min-h-0 flex-1 bg-gray-100">
				<SectionLayout
					layout={{
						className: `grid h-full min-h-0 w-full max-w-screen-2xl grid-cols-1 items-stretch ${
							category?.id ? 'lg:grid-cols-[minmax(0,1fr)_20rem]' : ''
						}`,
						columns: [
							{ id: 'main', className: 'min-w-0' },
							...(category?.id
								? [
										{
											id: 'sidebar',
											className:
												'flex min-h-0 flex-col divide-y divide-gray-200 border-l border-t border-gray-100 bg-white',
										},
								  ]
								: []),
						],
					}}
					sections={[
						{
							id: 'replies',
							column: 'main',
							title: 'Replies',
							hideTitleOnDesktop: true,
							content: (
								<div className="w-full min-w-0 space-y-8 bg-gray-50">
									<section>
										{rootReplies.map((reply, index) => {
											const nestedReplies = replies.filter(
												nestedReply => nestedReply.parent_id === reply.id
											);

											return (
												<div className="relative" key={reply.id}>
													{rootReplies.length > 1 && (
														<div
															aria-hidden="true"
															className={`pointer-events-none absolute left-[26px] w-px bg-purple-200 ${
																index === 0 ? 'top-[26px] sm:top-8' : 'top-0'
															} ${
																index === rootReplies.length - 1
																	? 'bottom-[calc(100%_-_1.625rem)] sm:bottom-[calc(100%_-_2rem)]'
																	: 'bottom-0'
															}`}
														/>
													)}
													<ReplyCard
														reply={reply}
														canModerate={canModerate}
														mentionableSingers={mentionableSingers}
														onReply={() => setReplyTo(reply.id)}
													/>
													{replyTo === reply.id && canReply && (
														<div className="ml-3 pl-4 sm:ml-5">
															<ReplyComposer
																topicId={topic.id}
																parentId={reply.id}
																mentionableSingers={mentionableSingers}
																onCancel={() => setReplyTo(null)}
															/>
														</div>
													)}
													{nestedReplies.length > 0 && (
														<div className="ml-3 pl-4 sm:ml-5">
															{nestedReplies.map((nestedReply, nestedIndex) => (
																<div
																	className={`relative ${
																		nestedIndex > 0 ? 'mt-3' : ''
																	}`}
																	key={nestedReply.id}
																>
																	{nestedReplies.length > 1 && (
																		<div
																			aria-hidden="true"
																			className={`pointer-events-none absolute left-[26px] w-px bg-purple-200 sm:left-7 ${
																				nestedIndex === 0
																					? 'top-[26px] sm:top-8'
																					: '-top-3'
																			} ${
																				nestedIndex === nestedReplies.length - 1
																					? 'bottom-[calc(100%_-_1.625rem)] sm:bottom-[calc(100%_-_2rem)]'
																					: 'bottom-0'
																			}`}
																		/>
																	)}
																	<ReplyCard
																		reply={nestedReply}
																		canModerate={canModerate}
																		mentionableSingers={mentionableSingers}
																	/>
																</div>
															))}
														</div>
													)}
												</div>
											);
										})}
										{rootReplies.length === 0 && !topic.is_locked && (
											<div className="rounded-lg m-4 border border-dashed border-gray-300 bg-white p-6 text-center text-sm text-gray-600">
												No replies yet. Start the conversation below.
											</div>
										)}
									</section>

									{canReply && !replyTo && (
										<ReplyComposer
											topicId={topic.id}
											parentId={null}
											mentionableSingers={mentionableSingers}
										/>
									)}
									{!canReply && topic.is_locked && (
										<p className="m-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
											This thread is locked.
										</p>
									)}
								</div>
							),
						},
						...(category?.id
							? [
									{
										id: 'channel-overview',
										column: 'sidebar',
										title: 'Channel overview',
										headerHorizontalPadding: 'px-4',
										action: canManageCategories && (
											<ButtonLink
												href={route('forum.categories.edit', { forum_category: category.id })}
												intent="secondary"
												weight="clear"
												size="sm"
											>
												<Icon icon="pencil" /> Edit
											</ButtonLink>
										),
										content: <ChannelOverviewSidebarSection category={category} />,
										mobileContent: <ChannelOverviewSidebarSection category={category} mobile />,
									},
									{
										id: 'channel-members',
										column: 'sidebar',
										title: 'Channel members',
										headerHorizontalPadding: 'px-4',
										action: canManageCategories && (
											<ButtonLink
												href={`${route('forum.categories.edit', {
													forum_category: category.id,
												})}?tab=members`}
												intent="secondary"
												weight="clear"
												size="sm"
											>
												<Icon icon="pencil" /> Edit
											</ButtonLink>
										),
										className: 'flex min-h-0 flex-1 flex-col',
										showOnMobile: false,
										content: <ChannelMembersSidebarSection category={category} />,
									},
							  ]
							: []),
					]}
				/>
			</main>
		</>
	);
};
Show.layout = page => <TenantLayout children={page} />;

export default Show;
