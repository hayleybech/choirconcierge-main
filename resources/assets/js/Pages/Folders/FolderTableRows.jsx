import React from 'react';
import { TableCell } from '../../components/Table/Table';
import FolderIcon from '../../components/FolderIcon';
import Icon from '../../components/Icon';
import DateTag from '../../components/DateTag';
import Button from '../../components/inputs/ButtonV2';
import ActionMenuItem from '../../components/ActionMenu/ActionMenuItem';
import { PageActionsMenu } from '../../components/PageTopBar';
import EnsembleBadges from '../../components/EnsembleBadges';
import useRoute from '../../hooks/useRoute';

export const DocumentRowDesktop = ({
	document,
	folder,
	permissions,
	setRenamingDocument,
	setRenameDocumentIsOpen,
	setDeletingDocument,
	showEnsemblesColumn,
	isInsideFolder = false,
}) => {
	return (
		<tr key={document.id}>
			<TableCell>
				<a href={document.download_url} download={document.title} target="_blank" className="text-purple-600">
					{isInsideFolder && <Icon icon="level-up-alt" className="fa-rotate-90 text-purple-500" />}
					<FolderIcon icon={document.icon} />
					{document.title}
				</a>
			</TableCell>
			{showEnsemblesColumn && <TableCell />}
			<TableCell>
				<DateTag icon="pencil" date={document.created_at} />
			</TableCell>
			<TableCell>
				<div className="flex items-center gap-2">
					{permissions['update_document'] && (
						<Button
							intent="secondary"
							size="sm"
							className="ml-2"
							onClick={e => {
								e.preventDefault();
								setRenamingDocument({ folder, document });
								setRenameDocumentIsOpen(true);
							}}
						>
							<Icon icon="edit" />
							Rename
						</Button>
					)}
					{permissions['delete_document'] && (
						<Button
							onClick={e => {
								e.preventDefault();
								setDeletingDocument(document);
							}}
							intent="danger"
							weight="clear"
							size="sm"
						>
							<Icon icon="fa-trash" /> Delete
						</Button>
					)}
				</div>
			</TableCell>
		</tr>
	);
};

export const FolderRowDesktop = ({
	folder,
	isOpen,
	toggleOpen,
	showEnsemblesColumn,
	permissions,
	setDeletingFolder,
}) => {
	const { route } = useRoute();
	return (
		<tr key={folder.id}>
			<TableCell>
				<a
					href="#"
					className="text-purple-600"
					onClick={e => {
						e.preventDefault();
						toggleOpen();
					}}
				>
					<Icon icon={isOpen ? 'folder-open' : 'folder'} mr className="text-purple-500" />
					{folder.title}
				</a>
			</TableCell>
			{showEnsemblesColumn && (
				<TableCell>
					<EnsembleBadges ensembles={folder.ensembles} className="space-x-1.5 space-y-1.5" />
				</TableCell>
			)}
			<TableCell>
				<DateTag icon="pencil" date={folder.created_at} />
			</TableCell>
			<TableCell>
				<div className="flex items-center gap-2">
					{permissions['update_folder'] && (
						<Button href={route('folders.edit', { folder })} intent="secondary" size="sm" className="ml-2">
							<Icon icon="edit" />
							Edit
						</Button>
					)}
					{permissions['delete_folder'] && (
						<Button
							onClick={e => {
								e.preventDefault();
								setDeletingFolder(folder);
							}}
							intent="danger"
							weight="clear"
							size="sm"
						>
							<Icon icon="fa-trash" /> Delete
						</Button>
					)}
				</div>
			</TableCell>
		</tr>
	);
};

export const DocumentRowMobile = ({
	document,
	folder,
	permissions,
	setRenamingDocument,
	setRenameDocumentIsOpen,
	setDeletingDocument,
	isInsideFolder = false,
}) => {
	return (
		<li key={document.id} className={!isInsideFolder ? 'border-b border-gray-200' : ''}>
			<div className="flex items-center hover:bg-gray-50">
				<a
					href={document.download_url}
					download={document.title}
					target="_blank"
					className="block min-w-0 flex-1"
				>
					<div className="flex items-center py-4 pl-4 sm:pl-6">
						<div className="min-w-0 flex-1 lg:grid lg:grid-cols-2 lg:gap-4">
							<div className="flex min-w-0 items-center">
								{isInsideFolder && (
									<Icon icon="level-up-alt" className="fa-rotate-90 text-purple-500" mr />
								)}
								<FolderIcon icon={document.icon} />
								<span className="truncate text-sm font-medium text-purple-600">{document.title}</span>
							</div>
						</div>
					</div>
				</a>
				<PageActionsMenu>
					{permissions['update_document'] && (
						<ActionMenuItem
							onClick={() => {
								setRenamingDocument({ folder, document });
								setRenameDocumentIsOpen(true);
							}}
						>
							<Icon icon="edit" mr />
							Rename
						</ActionMenuItem>
					)}
					{permissions['delete_document'] && (
						<ActionMenuItem onClick={() => setDeletingDocument(document)} intent="danger">
							<Icon icon="fa-trash" mr />
							Delete
						</ActionMenuItem>
					)}
				</PageActionsMenu>
			</div>
		</li>
	);
};

export const FolderRowMobile = ({
	folder,
	isOpen,
	toggleOpen,
	showEnsemblesColumn,
	permissions,
	setDeletingFolder,
}) => {
	const { route } = useRoute();
	return (
		<li key={folder.id}>
			<div className="flex items-center hover:bg-gray-50">
				<a
					href="#"
					onClick={e => {
						e.preventDefault();
						toggleOpen();
					}}
					className="block min-w-0 flex-1"
				>
					<div className="flex items-center py-4 pl-4 sm:pl-6">
						<div className="min-w-0 flex-1 lg:grid lg:grid-cols-2 lg:gap-4">
							<div className="flex min-w-0 items-center">
								<Icon icon={isOpen ? 'folder-open' : 'folder'} mr className="text-purple-500" />
								<span className="truncate text-sm font-medium text-purple-600">{folder.title}</span>
							</div>
							{showEnsemblesColumn && (
								<EnsembleBadges ensembles={folder.ensembles} className="mt-2 flex flex-wrap gap-1" />
							)}
						</div>
					</div>
				</a>
				<PageActionsMenu>
					{permissions['update_folder'] && (
						<ActionMenuItem url={route('folders.edit', { folder })}>
							<Icon icon="edit" mr />
							Edit
						</ActionMenuItem>
					)}
					{permissions['delete_folder'] && (
						<ActionMenuItem onClick={() => setDeletingFolder(folder)} intent="danger">
							<Icon icon="fa-trash" mr />
							Delete
						</ActionMenuItem>
					)}
				</PageActionsMenu>
			</div>
		</li>
	);
};
