import React from 'react';
import Tooltip from './Tooltip';

const markdownImagePattern = /!\[((?:\\.|[^\]])*)\]\((https?:\/\/[^)\s]+)\)/gi;
const reactAttributeNames = {
	allowfullscreen: 'allowFullScreen',
	cellpadding: 'cellPadding',
	cellspacing: 'cellSpacing',
	class: 'className',
	colspan: 'colSpan',
	contenteditable: 'contentEditable',
	crossorigin: 'crossOrigin',
	datetime: 'dateTime',
	for: 'htmlFor',
	frameborder: 'frameBorder',
	referrerpolicy: 'referrerPolicy',
	rowspan: 'rowSpan',
	srcset: 'srcSet',
	tabindex: 'tabIndex',
};

const getReactElementProps = element =>
	Array.from(element.attributes).reduce((props, attribute) => {
		const name = attribute.name.toLowerCase();

		if (/^on/i.test(name)) {
			return props;
		}

		if (name === 'style') {
			props.style = Array.from(element.style).reduce((styles, property) => {
				const reactProperty = property.startsWith('--')
					? property
					: property.replace(/-([a-z])/g, (_, letter) => letter.toUpperCase());
				styles[reactProperty] = element.style.getPropertyValue(property).trim();

				return styles;
			}, {});

			return props;
		}

		props[reactAttributeNames[name] ?? name] = attribute.value;

		return props;
	}, {});

const renderDomNode = (node, markdownImageDescriptions, key) => {
	if (node.nodeType === Node.TEXT_NODE) {
		return node.nodeValue;
	}

	if (node.nodeType !== Node.ELEMENT_NODE) {
		return null;
	}

	const element = React.createElement(
		node.tagName.toLowerCase(),
		{ ...getReactElementProps(node), key },
		...Array.from(node.childNodes).map((child, index) => renderDomNode(child, markdownImageDescriptions, index))
	);
	const description = markdownImageDescriptions.get(node);

	if (!markdownImageDescriptions.has(node)) {
		return element;
	}

	return description?.trim() ? (
		<Tooltip
			key={key}
			content={description}
			as="span"
			className="not-prose my-8"
			triggerProps={{ className: 'inline-flex flex-col items-center border-0 bg-transparent p-0 text-inherit' }}
		>
			<>
				{element}
				<span className="mt-1 text-center text-sm text-gray-600">{description}</span>
			</>
		</Tooltip>
	) : (
		<span key={key} className="not-prose my-8 inline-flex flex-col items-center">
			{element}
		</span>
	);
};

const renderMarkdownImages = content => {
	if (typeof content !== 'string' || !/(?:!\[|<img\b)/i.test(content) || typeof DOMParser === 'undefined') {
		return null;
	}

	const parsedDocument = new DOMParser().parseFromString(content, 'text/html');
	const textNodeWalker = parsedDocument.createTreeWalker(parsedDocument.body, NodeFilter.SHOW_TEXT);
	const textNodes = [];
	const markdownImageDescriptions = new WeakMap();
	let renderedImageCount = 0;
	let textNode = textNodeWalker.nextNode();

	while (textNode) {
		if (!textNode.parentElement?.closest('pre, code') && markdownImagePattern.test(textNode.nodeValue ?? '')) {
			textNodes.push(textNode);
		}

		markdownImagePattern.lastIndex = 0;
		textNode = textNodeWalker.nextNode();
	}

	parsedDocument.querySelectorAll('img').forEach(image => {
		if (image.closest('pre, code') || markdownImageDescriptions.has(image)) {
			return;
		}

		markdownImageDescriptions.set(image, image.getAttribute('alt') ?? '');
		renderedImageCount++;
	});

	textNodes.forEach(node => {
		const text = node.nodeValue ?? '';
		const matches = [...text.matchAll(markdownImagePattern)];
		const fragment = parsedDocument.createDocumentFragment();
		let offset = 0;

		matches.forEach(match => {
			const [markdownImage, description, url] = match;
			const matchOffset = match.index;
			fragment.append(parsedDocument.createTextNode(text.slice(offset, matchOffset)));

			try {
				const parsedUrl = new URL(url);
				if (!['http:', 'https:'].includes(parsedUrl.protocol) || !parsedUrl.hostname) {
					fragment.append(parsedDocument.createTextNode(markdownImage));
				} else {
					const image = parsedDocument.createElement('img');
					const alt = description.replace(/\\([\\\]])/g, '$1');
					image.setAttribute('src', url);
					image.setAttribute('alt', alt);
					image.setAttribute('class', 'my-0');
					image.setAttribute('loading', 'lazy');
					image.setAttribute('decoding', 'async');
					image.setAttribute('referrerpolicy', 'no-referrer');
					markdownImageDescriptions.set(image, alt);
					renderedImageCount++;
					fragment.append(image);
				}
			} catch {
				fragment.append(parsedDocument.createTextNode(markdownImage));
			}

			offset = matchOffset + markdownImage.length;
		});

		fragment.append(parsedDocument.createTextNode(text.slice(offset)));
		node.replaceWith(fragment);
	});

	if (renderedImageCount === 0) {
		return null;
	}

	return Array.from(parsedDocument.body.childNodes).map((node, index) =>
		renderDomNode(node, markdownImageDescriptions, index)
	);
};

const Prose = ({ className = '', content }) => {
	const renderedContent = renderMarkdownImages(content);
	const contentProps = renderedContent
		? { children: renderedContent }
		: { dangerouslySetInnerHTML: { __html: content } };

	return <div className={`prose [&>li]:mb-0 ${className}`} {...contentProps} />;
};

export default Prose;
