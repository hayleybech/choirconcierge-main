import React from 'react';
import { Link } from '@inertiajs/react';
import Table, { TableCell, TBody, THead, TableHeading } from '../../../components/Table/Table';
import Button from '../../../components/inputs/ButtonV2';
import ButtonLink from '../../../components/inputs/ButtonLinkV2';
import Icon from '../../../components/Icon';
import useRoute from '../../../hooks/useRoute';
import ChannelName from '../ChannelName';

const ChannelsTable = ({ categories, canManageCategories, showEnsemblesColumn, showDeleteCategory }) => {
	const { route } = useRoute();

	return (
		<Table>
			<THead>
				<tr>
					<TableHeading>Channel</TableHeading>
					{showEnsemblesColumn && <TableHeading>Ensembles</TableHeading>}
					<TableHeading>Threads</TableHeading>
					<TableHeading className="text-right">Actions</TableHeading>
				</tr>
			</THead>
			<TBody>
				{categories.length > 0 ? (
					categories.map(category => (
						<tr key={category.id}>
							<TableCell className="font-medium text-gray-900">
								{category.can_view_topics ? (
									<Link
										href={route('forum.categories.topics.index', { forum_category: category.id })}
										className="text-purple-800 hover:underline"
									>
										<ChannelName name={category.title} colour={category.colour} />
									</Link>
								) : (
									<ChannelName name={category.title} colour={category.colour} />
								)}
							</TableCell>
							{showEnsemblesColumn && (
								<TableCell>
									{category.is_choir_wide
										? 'All Ensembles'
										: category.ensembles.length > 0
										? category.ensembles.map(ensemble => ensemble.name).join(', ')
										: 'No active ensembles'}
								</TableCell>
							)}
							<TableCell>
								{category.can_view_topics ? (
									<Link
										href={route('forum.categories.topics.index', { forum_category: category.id })}
										className="text-purple-800"
									>
										{category.topics_count} {category.topics_count === 1 ? 'thread' : 'threads'}
									</Link>
								) : (
									<span aria-label="Restricted">—</span>
								)}
							</TableCell>
							<TableCell>
								<div className="flex justify-end gap-2">
									{canManageCategories && (
										<>
											<ButtonLink
												href={route('forum.categories.edit', { forum_category: category.id })}
												intent="secondary"
												weight="clear"
												size="sm"
											>
												<Icon icon="pencil" /> Edit
											</ButtonLink>
											<Button
												intent="danger"
												weight="clear"
												size="sm"
												onClick={() => showDeleteCategory(category)}
											>
												<Icon icon="trash" /> Delete
											</Button>
										</>
									)}
								</div>
							</TableCell>
						</tr>
					))
				) : (
					<tr>
						<TableCell colSpan={showEnsemblesColumn ? 4 : 3} className="text-center">
							No channels have been created yet.
						</TableCell>
					</tr>
				)}
			</TBody>
		</Table>
	);
};

export default ChannelsTable;
