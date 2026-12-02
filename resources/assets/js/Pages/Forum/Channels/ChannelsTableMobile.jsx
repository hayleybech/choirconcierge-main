import React from 'react';
import { Link } from '@inertiajs/react';
import TableMobile, { TableMobileHeader, TableMobileListItem } from '../../../components/Table/TableMobile';
import Button from '../../../components/inputs/ButtonV2';
import Icon from '../../../components/Icon';
import useRoute from '../../../hooks/useRoute';

const ChannelsTableMobile = ({ categories, canManageCategories, showEditCategory, showDeleteCategory }) => {
	const { route } = useRoute();
	const bulkEdit = {
		isActiveMobile: false,
		noun: 'Channel',
		selectedIds: [],
		totalItems: categories.length,
	};

	return (
		<div>
			<TableMobileHeader bulkEdit={bulkEdit} />
			<TableMobile>
				{categories.length > 0 ? (
					categories.map(category => (
						<TableMobileListItem key={category.id}>
							<div className="flex items-center justify-between gap-2 px-4 py-4 sm:px-6">
								<div className="flex min-w-0 items-baseline gap-2">
									<div className="min-w-0">
										<p className="truncate text-sm text-gray-700">{category.title}</p>
										<p className="truncate text-xs text-gray-500">
											{category.is_choir_wide
												? 'Choir-wide'
												: category.ensembles.length > 0
												? category.ensembles.map(ensemble => ensemble.name).join(', ')
												: 'No active ensembles'}
										</p>
									</div>
									{category.can_view_topics ? (
										<Link
											href={route('forum.categories.topics.index', {
												forum_category: category.id,
											})}
											className="shrink-0 text-xs text-purple-800"
										>
											{category.topics_count} {category.topics_count === 1 ? 'thread' : 'threads'}
										</Link>
									) : (
										<span aria-label="Restricted" className="shrink-0 text-xs text-gray-500">
											—
										</span>
									)}
								</div>
								{canManageCategories && (
									<div className="flex shrink-0 justify-end gap-2">
										<Button
											intent="secondary"
											weight="clear"
											size="sm"
											onClick={() => showEditCategory(category)}
										>
											<Icon icon="edit" />
											Edit
										</Button>
										<Button
											intent="danger"
											weight="clear"
											size="sm"
											onClick={() => showDeleteCategory(category)}
										>
											<Icon icon="trash" /> Delete
										</Button>
									</div>
								)}
							</div>
						</TableMobileListItem>
					))
				) : (
					<TableMobileListItem>
						<p className="px-4 py-6 text-center text-sm text-gray-500 sm:px-6">
							No channels have been created yet.
						</p>
					</TableMobileListItem>
				)}
			</TableMobile>
		</div>
	);
};

export default ChannelsTableMobile;
