import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import Prose from './Prose';

it('renders markdown images without changing linked images or code examples', () => {
	const markdownImageUrl = 'https://images.example.test/choir-photo.jpg?size=large';
	const imageWithoutDescriptionUrl = 'https://images.example.test/no-description.png';
	const linkedImageUrl = 'https://images.example.test/linked-photo.png';
	render(
		<Prose
			content={`<p>![Choir rehearsal](${markdownImageUrl})</p><p>![](${imageWithoutDescriptionUrl})</p><p><a href="${linkedImageUrl}">Image link</a></p><pre><code>![Code sample](${markdownImageUrl})</code></pre>`}
		/>
	);

	expect(screen.getByRole('img', { name: 'Choir rehearsal' }).getAttribute('src')).toBe(markdownImageUrl);
	expect(screen.getByText('Choir rehearsal').textContent).toBe('Choir rehearsal');
	const imageWithoutDescription = screen.getByRole('img', { name: '' });
	expect(imageWithoutDescription.parentElement.children).toHaveLength(1);
	expect(screen.getByRole('link', { name: 'Image link' }).getAttribute('href')).toBe(linkedImageUrl);
	expect(screen.queryByRole('img', { name: 'Code sample' })).toBeNull();
	expect(screen.getByText(`![Code sample](${markdownImageUrl})`)).toBeTruthy();

	fireEvent.mouseEnter(screen.getByRole('img', { name: 'Choir rehearsal' }).parentElement);

	expect(screen.getByRole('tooltip').textContent).toBe('Choir rehearsal');
});

it('shows descriptions for server-rendered markdown images and omits empty captions', () => {
	const imageUrl = 'https://images.example.test/thread-photo.jpg';
	render(
		<Prose
			content={`<p><img src="${imageUrl}" alt="Thread photo"></p><p><img src="https://images.example.test/empty-alt.jpg" alt=""></p>`}
		/>
	);

	expect(screen.getByRole('img', { name: 'Thread photo' })).toBeTruthy();
	expect(screen.getByText('Thread photo')).toBeTruthy();
	expect(screen.getByRole('img', { name: '' })).toBeTruthy();
	expect(screen.queryByText('empty-alt')).toBeNull();
});
