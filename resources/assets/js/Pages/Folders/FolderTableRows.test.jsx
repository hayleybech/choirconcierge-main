import React from 'react';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom';
import { vi } from 'vitest';
import { DocumentRowMobile, FolderRowMobile } from './FolderTableRows';

vi.mock('@inertiajs/react', async () => {
	const React = await import('react');

	return {
		Link: React.forwardRef(({ href, children }, ref) => (
			<a href={href} ref={ref}>
				{children}
			</a>
		)),
	};
});

vi.mock('../../hooks/useRoute', () => ({
	default: () => ({
		route: (name, { folder } = {}) => `/${name}${folder ? `/${folder.id}` : ''}`,
	}),
}));

test('keeps folder actions separate from the expand link', async () => {
	const user = userEvent.setup();
	const folder = { id: 5, title: 'Sopranos', ensembles: [] };
	const toggleOpen = vi.fn();
	const setDeletingFolder = vi.fn();

	render(
		<ul>
			<FolderRowMobile
				folder={folder}
				isOpen={false}
				toggleOpen={toggleOpen}
				showEnsemblesColumn={false}
				permissions={{ update_folder: true, delete_folder: true }}
				setDeletingFolder={setDeletingFolder}
			/>
		</ul>
	);

	const row = screen.getByText('Sopranos').closest('li');
	await user.click(within(row).getByRole('button', { name: 'Open actions' }));
	expect(toggleOpen).not.toHaveBeenCalled();
	expect(
		within(row)
			.getByText('Edit')
			.closest('a')
	).toHaveAttribute('href', '/folders.edit/5');
	await user.click(within(row).getByText('Delete'));
	expect(setDeletingFolder).toHaveBeenCalledWith(folder);
	expect(toggleOpen).not.toHaveBeenCalled();
});

test('opens document rename and delete dialogs from the row menu', async () => {
	const user = userEvent.setup();
	const folder = { id: 5 };
	const document = { id: 3, title: 'anthem.pdf', download_url: '/documents/3', icon: 'fa-file' };
	const setRenamingDocument = vi.fn();
	const setRenameDocumentIsOpen = vi.fn();
	const setDeletingDocument = vi.fn();

	render(
		<ul>
			<DocumentRowMobile
				document={document}
				folder={folder}
				permissions={{ update_document: true, delete_document: true }}
				setRenamingDocument={setRenamingDocument}
				setRenameDocumentIsOpen={setRenameDocumentIsOpen}
				setDeletingDocument={setDeletingDocument}
			/>
		</ul>
	);

	const row = screen.getByText('anthem.pdf').closest('li');
	expect(
		within(row)
			.getByText('anthem.pdf')
			.closest('a')
	).toHaveAttribute('href', '/documents/3');
	await user.click(within(row).getByRole('button', { name: 'Open actions' }));
	await user.click(within(row).getByText('Rename'));
	expect(setRenamingDocument).toHaveBeenCalledWith({ folder, document });
	expect(setRenameDocumentIsOpen).toHaveBeenCalledWith(true);

	await user.click(within(row).getByRole('button', { name: 'Open actions' }));
	await user.click(within(row).getByText('Delete'));
	expect(setDeletingDocument).toHaveBeenCalledWith(document);
});
