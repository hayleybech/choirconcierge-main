import React from 'react';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeAll, vi } from 'vitest';
import RichTextInput from './RichTextInput';

beforeAll(() => {
	document.elementFromPoint = () => null;
	Range.prototype.getBoundingClientRect = () => ({ top: 0, right: 0, bottom: 0, left: 0, width: 0, height: 0 });
	Range.prototype.getClientRects = () => [];
});

it('shows singer avatars in mention suggestions and inserts a membership reference', async () => {
	const user = userEvent.setup();
	const updateFn = vi.fn();
	render(
		<RichTextInput
			value=""
			updateFn={updateFn}
			ariaLabel="Thread message"
			mentionableSingers={[{ id: 42, name: 'Avery Singer', avatar_url: '/avery.jpg' }]}
		/>
	);

	await user.type(screen.getByRole('textbox', { name: 'Thread message' }), '@av');
	const suggestion = await screen.findByRole('option', { name: /Avery Singer/ });

	expect(
		within(suggestion)
			.getByRole('img', { name: 'Avery Singer' })
			.getAttribute('src')
	).toBe('/avery.jpg');
	await user.click(suggestion);

	await waitFor(() => expect(updateFn).toHaveBeenLastCalledWith(expect.stringContaining('data-mention-id="42"')));
});

it('loads saved rich text into the editor when editing', async () => {
	render(<RichTextInput value="<p>Previously saved thread text</p>" updateFn={vi.fn()} ariaLabel="Message" />);

	expect(await screen.findByText('Previously saved thread text')).toBeTruthy();
});

it('does not render nested buttons in the toolbar', () => {
	const { container } = render(<RichTextInput value="" updateFn={vi.fn()} ariaLabel="Message" />);

	expect(container.querySelector('button button')).toBeNull();
});

it('hides compact editor controls by default and lets users toggle them', async () => {
	const user = userEvent.setup();
	render(<RichTextInput value="" updateFn={vi.fn()} ariaLabel="Message" compact />);

	expect(screen.queryByRole('button', { name: 'Insert markdown image' })).toBeNull();
	expect(screen.queryByText(/\d+ \/ 5000 chars used \(Includes HTML\)/)).toBeNull();

	const toggleButton = screen.getByRole('button', { expanded: false });
	expect(toggleButton.getAttribute('aria-expanded')).toBe('false');
	await user.click(toggleButton);

	expect(toggleButton.getAttribute('aria-expanded')).toBe('true');
	expect(await screen.findByRole('button', { name: 'Insert markdown image' })).toBeTruthy();
	expect(screen.getByText(/\d+ \/ 5000 chars used \(Includes HTML\)/)).toBeTruthy();

	const hideButton = screen.getByRole('button', { expanded: true });
	expect(hideButton.getAttribute('aria-expanded')).toBe('true');
	await user.click(hideButton);

	expect(screen.queryByRole('button', { name: 'Insert markdown image' })).toBeNull();
	expect(screen.queryByText(/\d+ \/ 5000 chars used \(Includes HTML\)/)).toBeNull();
});

it('inserts a markdown image from the shared toolbar', async () => {
	const user = userEvent.setup();
	const updateFn = vi.fn();
	render(<RichTextInput value="" updateFn={updateFn} ariaLabel="Message" />);

	await user.click(screen.getByRole('button', { name: 'Insert markdown image' }));
	await user.type(screen.getByRole('textbox', { name: 'Image URL' }), 'https://images.example.test/choir.jpg');
	await user.type(screen.getByRole('textbox', { name: 'Image description' }), 'Choir rehearsal');
	await user.click(screen.getByRole('button', { name: 'Insert image' }));

	expect(await screen.findByRole('img', { name: 'Choir rehearsal' })).toBeTruthy();
	await waitFor(() => expect(updateFn).toHaveBeenLastCalledWith(expect.stringContaining('![Choir rehearsal](https://images.example.test/choir.jpg)')));
});

it('renders pasted markdown images instead of turning their URLs into links', async () => {
	const user = userEvent.setup();
	const updateFn = vi.fn();
	const markdownImage = '![Choir rehearsal](https://images.example.test/choir.jpg)';
	render(<RichTextInput value="" updateFn={updateFn} ariaLabel="Message" />);

	const editor = screen.getByRole('textbox', { name: 'Message' });
	await user.click(editor);
	await user.paste(markdownImage);

	const image = await screen.findByRole('img', { name: 'Choir rehearsal' });
	expect(image.getAttribute('src')).toBe('https://images.example.test/choir.jpg');
	expect(screen.queryByRole('link')).toBeNull();
	await waitFor(() => expect(updateFn).toHaveBeenLastCalledWith(expect.stringContaining(markdownImage)));
});

it('renders saved markdown images in the editor', async () => {
	render(
		<RichTextInput
			value="<p>![Choir rehearsal](https://images.example.test/choir.jpg)</p>"
			updateFn={vi.fn()}
			ariaLabel="Message"
		/>
	);

	expect(await screen.findByRole('img', { name: 'Choir rehearsal' })).toBeTruthy();
});
