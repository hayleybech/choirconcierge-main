import React, { useRef, useState } from 'react';
import { nl2br } from '../../util';
import { EditorContent, useEditor } from '@tiptap/react';
import { mergeAttributes, Node, nodeInputRule, nodePasteRule } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import RichTextMenu from './RichTextMenu';
import { Underline } from '@tiptap/extension-underline';
import { Link } from '@tiptap/extension-link';
import Button from './ButtonV2';
import Icon from '../Icon';

const markdownImagePattern = /!\[((?:\\.|[^\]])*)\]\((https?:\/\/[^)\s]+)\)/gi;
const markdownImageInputPattern = /!\[((?:\\.|[^\]])*)\]\((https?:\/\/[^)\s]+)\)$/i;

const isSafeMarkdownImageUrl = url => {
	try {
		const parsedUrl = new URL(url);

		return ['http:', 'https:'].includes(parsedUrl.protocol) && parsedUrl.hostname !== '';
	} catch {
		return false;
	}
};

const getMarkdownImageAttributes = match => {
	const [, description, url] = match;

	return isSafeMarkdownImageUrl(url)
		? { src: url, alt: description.replace(/\\([\\\]])/g, '$1') }
		: false;
};

const MarkdownImage = Node.create({
	name: 'markdownImage',
	priority: 1001,
	group: 'inline',
	inline: true,
	atom: true,
	addAttributes() {
		return {
			src: { default: null },
			alt: { default: '' },
		};
	},
	parseHTML() {
		return [
			{
				tag: 'img[data-markdown-image]',
				getAttrs: element => (isSafeMarkdownImageUrl(element.getAttribute('src')) ? null : false),
			},
		];
	},
	renderHTML({ HTMLAttributes }) {
		return [
			'img',
			mergeAttributes(HTMLAttributes, {
				'data-markdown-image': 'true',
				'class': 'not-prose my-0',
				'loading': 'lazy',
				'decoding': 'async',
				'referrerpolicy': 'no-referrer',
			}),
		];
	},
	addInputRules() {
		return [
			nodeInputRule({
				find: markdownImageInputPattern,
				type: this.type,
				getAttributes: getMarkdownImageAttributes,
			}),
		];
	},
	addPasteRules() {
		return [
			nodePasteRule({
				find: markdownImagePattern,
				type: this.type,
				getAttributes: getMarkdownImageAttributes,
			}),
		];
	},
});

const convertMarkdownImagesToEditorHtml = content => {
	if (typeof content !== 'string' || !content.includes('![') || typeof DOMParser === 'undefined') {
		return content;
	}

	const parsedDocument = new DOMParser().parseFromString(content, 'text/html');
	const textNodeWalker = parsedDocument.createTreeWalker(parsedDocument.body, NodeFilter.SHOW_TEXT);
	const textNodes = [];
	let textNode = textNodeWalker.nextNode();

	while (textNode) {
		if (!textNode.parentElement?.closest('pre, code') && markdownImagePattern.test(textNode.nodeValue ?? '')) {
			textNodes.push(textNode);
		}

		markdownImagePattern.lastIndex = 0;
		textNode = textNodeWalker.nextNode();
	}

	textNodes.forEach(node => {
		const text = node.nodeValue ?? '';
		const matches = [...text.matchAll(markdownImagePattern)];
		const fragment = parsedDocument.createDocumentFragment();
		let offset = 0;

		matches.forEach(match => {
			const [markdownImage, description, url] = match;
			const matchOffset = match.index;
			fragment.append(parsedDocument.createTextNode(text.slice(offset, matchOffset)));

			if (isSafeMarkdownImageUrl(url)) {
				const image = parsedDocument.createElement('img');
				image.setAttribute('src', url);
				image.setAttribute('alt', description.replace(/\\([\\\]])/g, '$1'));
				image.setAttribute('data-markdown-image', 'true');
				fragment.append(image);
			} else {
				fragment.append(parsedDocument.createTextNode(markdownImage));
			}

			offset = matchOffset + markdownImage.length;
		});

		fragment.append(parsedDocument.createTextNode(text.slice(offset)));
		node.replaceWith(fragment);
	});

	return parsedDocument.body.innerHTML;
};

const serializeMarkdownImages = content => {
	if (typeof content !== 'string' || !content.includes('data-markdown-image') || typeof DOMParser === 'undefined') {
		return content;
	}

	const parsedDocument = new DOMParser().parseFromString(content, 'text/html');
	parsedDocument.querySelectorAll('img[data-markdown-image]').forEach(image => {
		const src = image.getAttribute('src') ?? '';

		if (!isSafeMarkdownImageUrl(src)) {
			return;
		}

		const description = (image.getAttribute('alt') ?? '').replace(/\\/g, '\\\\').replace(/\]/g, '\\]');
		image.replaceWith(parsedDocument.createTextNode(`![${description}](${src})`));
	});

	return parsedDocument.body.innerHTML;
};

const SingerMention = Node.create({
	name: 'singerMention',
	group: 'inline',
	inline: true,
	atom: true,
	selectable: false,
	addAttributes() {
		return {
			id: {
				default: null,
				parseHTML: element => element.getAttribute('data-mention-id'),
				renderHTML: attributes => ({ 'data-mention-id': attributes.id }),
			},
			label: {
				default: '',
				parseHTML: element => element.getAttribute('data-mention-name'),
				renderHTML: attributes => ({ 'data-mention-name': attributes.label }),
			},
		};
	},
	parseHTML() {
		return [{ tag: 'span[data-mention-id]' }];
	},
	renderHTML({ node, HTMLAttributes }) {
		return ['span', mergeAttributes(HTMLAttributes, { class: 'singer-mention' }), `@${node.attrs.label}`];
	},
});

const getMentionContext = editor => {
	const { selection } = editor.state;
	if (!selection.empty || !selection.$from.parent.isTextblock) {
		return null;
	}

	const textBeforeCursor = selection.$from.parent.textBetween(0, selection.$from.parentOffset, '\n', '\0');
	const match = /(^|\s)@([\p{L}\p{N}_. '-]*)$/u.exec(textBeforeCursor);
	if (!match) {
		return null;
	}

	return {
		from: selection.from - match[0].length + match[1].length,
		to: selection.from,
		query: match[2],
	};
};

const getMentionOptions = (singers, query) =>
	singers
		.filter(singer => singer.name.toLocaleLowerCase().includes(query.toLocaleLowerCase()))
		.slice(0, 6);

const RichTextInput = ({
	value,
	updateFn,
	max = 5000,
	id,
	ariaLabel,
	required = false,
	mentionableSingers = [],
	compact = false,
}) => {
	const [mentionContext, setMentionContext] = useState(null);
	const [showCompactControls, setShowCompactControls] = useState(false);
	const [selectedMentionIndex, setSelectedMentionIndex] = useState(0);
	const showEditorControls = !compact || showCompactControls;
	const mentionContextRef = useRef(mentionContext);
	const mentionableSingersRef = useRef(mentionableSingers);
	const selectedMentionIndexRef = useRef(selectedMentionIndex);
	const selectMentionRef = useRef(null);
	mentionContextRef.current = mentionContext;
	mentionableSingersRef.current = mentionableSingers;
	selectedMentionIndexRef.current = selectedMentionIndex;
	const updateMentionContext = editor => {
		setMentionContext(getMentionContext(editor));
		setSelectedMentionIndex(0);
	};

	const editor = useEditor({
			extensions: [
			StarterKit,
			Underline,
			SingerMention,
			MarkdownImage,
			Link.configure({
				HTMLAttributes: {
					class: 'text-purple-700',
				},
				openOnClick: false,
			}),
		],
		content: convertMarkdownImagesToEditorHtml(nl2br(value)),
		onUpdate({ editor }) {
			updateFn(serializeMarkdownImages(editor.getHTML()));
			updateMentionContext(editor);
		},
		onSelectionUpdate({ editor }) {
			updateMentionContext(editor);
		},
		editorProps: {
			handleKeyDown(view, event) {
				const context = mentionContextRef.current;
				if (!context) {
					return false;
				}

				const options = getMentionOptions(mentionableSingersRef.current, context.query);
				if (options.length === 0) {
					return false;
				}

				if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
					event.preventDefault();
					setSelectedMentionIndex(index =>
						event.key === 'ArrowDown'
							? (index + 1) % options.length
							: (index - 1 + options.length) % options.length
					);
					return true;
				}

				if (event.key === 'Enter' || event.key === 'Tab') {
					event.preventDefault();
					selectMentionRef.current?.(options[selectedMentionIndexRef.current] ?? options[0]);
					return true;
				}

				if (event.key === 'Escape') {
					event.preventDefault();
					setMentionContext(null);
					return true;
				}

				return false;
			},
			attributes: {
				'class': `prose sm:max-w-none ${compact ? 'p-2' : 'p-4'} bg-white focus:outline-none rounded-md`,
				id,
				'role': 'textbox',
				'aria-label': ariaLabel,
				'aria-multiline': 'true',
				'aria-required': required ? 'true' : undefined,
			},
		},
	});
	const selectMention = singer => {
		const context = mentionContextRef.current;
		if (!editor || !context || !singer) {
			return;
		}

		editor
			.chain()
			.focus()
			.deleteRange({ from: context.from, to: context.to })
			.insertContent([
				{ type: 'singerMention', attrs: { id: singer.id, label: singer.name } },
				{ type: 'text', text: ' ' },
			])
			.run();
		setMentionContext(null);
	};
	selectMentionRef.current = selectMention;
	const mentionOptions = mentionContext ? getMentionOptions(mentionableSingers, mentionContext.query) : [];

	let charsUsed = editor?.getHTML()?.length ?? 0;
	return (
		<div className="relative rounded-md border border-gray-300 ring-1 ring-transparent focus-within:ring-purple-500 focus-within:border-purple-500 bg-white">
			{showEditorControls && <RichTextMenu editor={editor} compact={compact} />}
			<EditorContent editor={editor} className="" />
			{mentionOptions.length > 0 && (
				<div
					aria-label="Singer suggestions"
					className="absolute left-2 top-10 z-40 max-h-56 w-72 max-w-[calc(100%-1rem)] overflow-y-auto rounded-md border border-gray-200 bg-white p-1 shadow-lg"
					role="listbox"
				>
					{mentionOptions.map((singer, index) => (
						<button
							aria-selected={index === selectedMentionIndex}
							className={`flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-sm ${
								index === selectedMentionIndex
									? 'bg-purple-50 text-purple-900'
									: 'text-gray-700 hover:bg-gray-50'
							}`}
							key={singer.id}
							onClick={() => selectMention(singer)}
							onMouseDown={event => event.preventDefault()}
							role="option"
							type="button"
						>
							{singer.avatar_url ? (
								<img
									alt={singer.name}
									className="h-7 w-7 rounded-full object-cover"
									src={singer.avatar_url}
								/>
							) : (
								<span
									aria-label={`${singer.name} avatar`}
									className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-purple-100 text-xs font-semibold text-purple-800"
									role="img"
								>
									{singer.name.charAt(0).toUpperCase()}
								</span>
							)}
							<span className="truncate">{singer.name}</span>
						</button>
					))}
				</div>
			)}

			<div className="flex items-center justify-between px-2 py-1">
				<div>
					{compact && (
						<Button
							intent={showCompactControls ? 'selected' : 'secondary'}
							weight="clear"
							size="sm"
							aria-expanded={showCompactControls}
							className="rounded-full"
							onClick={() => setShowCompactControls(visible => !visible)}
							type="button"
						>
							<Icon icon="text-size" type="regular" />
						</Button>
					)}
				</div>
				{showEditorControls && (
					<div className="flex items-center gap-2 text-xs">
						<div className="text-gray-500">Markdown supported</div>
						<span aria-hidden="true">·</span>
						<div className={`${charsUsed >= max ? 'text-red-500' : 'text-gray-500'}`}>
							{charsUsed} /{' '}
							<span className="sm:hidden">{max === 20000 ? '20k' : max} ch used incl. HTML</span>
							<span className="hidden sm:inline">{max} chars used (Includes HTML)</span>
						</div>
					</div>
				)}
			</div>
		</div>
	);
};

export default RichTextInput;
