import React, { useState } from 'react';
import { router } from '@inertiajs/react';
import TenantLayout from '../../../Layouts/TenantLayout';
import AppHead from '../../../components/AppHead';
import Badge from '../../../components/Badge';
import EmptyState from '../../../components/EmptyState';
import Icon from '../../../components/Icon';
import Button from '../../../components/inputs/ButtonV2';
import useRoute from '../../../hooks/useRoute';
import ForumPageLayout from '../ForumPageLayout';
import CategoryForm from '../CategoryForm';
import { ChannelName } from '../ChannelBadge';
import TopicList from '../Topics/TopicList';

const Index = ({ categories, ensembles, canManageCategories, setSidebarOpen }) => {
	const { route } = useRoute();
	const [activeForm, setActiveForm] = useState(null);
	const formCategory = activeForm === 'new' ? null : activeForm;
	const actions =
		canManageCategories && !activeForm
			? [{ label: 'New channel', icon: 'plus', onClick: () => setActiveForm('new') }]
			: [];

	const deleteCategory = category => {
		if (window.confirm(`Delete the "# ${category.title}" channel?`)) {
			router.delete(route('forum.categories.destroy', { forum_category: category.id }), {
				preserveScroll: true,
			});
		}
	};

	return (
		<>
			<AppHead title="Channels" />
			<ForumPageLayout
				title="Channels"
				description="Browse threads grouped by channel."
				activeTab="channels"
				actions={actions}
				setSidebarOpen={setSidebarOpen}
			>
				<div className="mx-auto max-w-5xl space-y-5">
					{activeForm && (
						<CategoryForm
							key={formCategory?.id ?? 'new'}
							category={formCategory}
							ensembles={ensembles}
							onCancel={() => setActiveForm(null)}
						/>
					)}

					<section className="space-y-4">
						<div className="flex items-end justify-between gap-3">
							<div>
								<h2 className="text-lg font-semibold text-gray-900">Threads by channel</h2>
								<p className="mt-1 text-sm text-gray-500">
									Threads are grouped by the channel they belong to.
								</p>
							</div>
							<span className="text-sm text-gray-500">
								{categories.length} {categories.length === 1 ? 'channel' : 'channels'}
							</span>
						</div>

						{categories.length > 0 ? (
							<div className="space-y-4">
								{categories.map(category => (
									<article
										key={category.id}
										className="rounded-lg border border-gray-200 bg-white p-5 shadow-sm sm:p-6"
									>
										<div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
											<div className="flex min-w-0 items-start gap-4">
												<div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-purple-50 text-purple-700">
													<Icon icon="comments" />
												</div>
												<div className="min-w-0">
													<div className="flex flex-wrap items-center gap-2">
														<h3 className="font-semibold text-gray-900">
															<ChannelName name={category.title} />
														</h3>
														<Badge
															colour={
																category.is_choir_wide
																	? 'bg-purple-100 text-purple-800'
																	: 'bg-gray-100'
															}
														>
															{category.is_choir_wide ? 'Choir-wide' : 'Ensemble'}
														</Badge>
													</div>
													<p className="mt-1 text-sm text-gray-600">
														{category.is_choir_wide
															? 'Visible to all active choir members'
															: category.ensembles.length > 0
															? `Visible to ${category.ensembles
																	.map(ensemble => ensemble.name)
																	.join(', ')}`
															: 'Restricted to ensembles that are no longer available'}
													</p>
												</div>
											</div>
											<div className="flex shrink-0 flex-wrap items-center gap-2 sm:justify-end">
												{category.can_view_topics && (
													<Button
														href={route('forum.categories.topics.index', {
															forum_category: category.id,
														})}
														intent="primary"
														weight="outline"
													>
														View threads
														<Icon icon="arrow-right" />
													</Button>
												)}
												{canManageCategories && (
													<>
														<Button
															intent="secondary"
															weight="clear"
															size="sm"
															onClick={() => setActiveForm(category)}
														>
															<Icon icon="pencil" /> Edit
														</Button>
														<Button
															intent="danger"
															weight="clear"
															size="sm"
															onClick={() => deleteCategory(category)}
														>
															<Icon icon="trash" /> Delete
														</Button>
													</>
												)}
											</div>
										</div>
										<div className="mt-5">
											<TopicList
												topics={category.topics}
												showCategories={false}
												emptyTitle="No threads in this channel yet"
												emptyDescription="There are no threads in this channel yet."
											/>
										</div>
									</article>
								))}
							</div>
						) : (
							<div className="rounded-lg border border-gray-200 bg-white shadow-sm">
								<EmptyState
									title="No channels available"
									description="There are no channels available to you yet."
									icon="comments"
								/>
							</div>
						)}
					</section>
				</div>
			</ForumPageLayout>
		</>
	);
};

Index.layout = page => <TenantLayout children={page} />;

export default Index;
