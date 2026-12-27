import React from 'react';
import TableMobile, { TableMobileHeader, TableMobileListItem } from '../../components/Table/TableMobile';
import Icon from '../../components/Icon';
import ActionMenuItem from '../../components/ActionMenu/ActionMenuItem';
import { PageActionsMenu } from '../../components/PageTopBar';
import { Link, usePage } from '@inertiajs/react';
import useRoute from '../../hooks/useRoute';

const EventTypeTableMobile = ({ categories, showEditCategory, showDeleteCategory }) => {
	const { can } = usePage().props;
	const { route } = useRoute();

	const bulkEdit = {
		isActiveMobile: false,
		noun: 'Event Type',
		selectedIds: [],
		totalItems: categories.length,
	};

	return (
		<div>
			<TableMobileHeader bulkEdit={bulkEdit} />
			<TableMobile>
				{categories.map(category => (
					<TableMobileListItem key={category.id}>
						<div className="flex items-center justify-between px-4 py-4 sm:px-6 gap-2">
							<div className="flex items-center min-w-0 gap-2">
								<span className="text-sm text-gray-700 truncate">{category.title}</span>
								<Link
									href={route('events.index')}
									data={{ filter: { 'type.id': [category.id], 'date': '' } }}
									className="text-purple-800 text-xs"
								>
									{category.events_count} {category.events_count === 1 ? 'event' : 'events'}
								</Link>
							</div>
							<PageActionsMenu>
								{can.create_event && (
									<ActionMenuItem onClick={() => showEditCategory(category)}>
										<Icon icon="edit" mr />
										Edit
									</ActionMenuItem>
								)}
								{can.create_event && (
									<ActionMenuItem onClick={() => showDeleteCategory(category)} intent="danger">
										<Icon icon="trash" mr />
										Delete
									</ActionMenuItem>
								)}
							</PageActionsMenu>
						</div>
					</TableMobileListItem>
				))}
			</TableMobile>
		</div>
	);
};

export default EventTypeTableMobile;
