import React, { useRef, useState } from 'react';
import { nl2br } from '../../util';
import { EditorContent, useEditor } from '@tiptap/react';
import { mergeAttributes, Node } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import RichTextMenu from './RichTextMenu';
import { Underline } from '@tiptap/extension-underline';
import { Link } from '@tiptap/extension-link';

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
}) => {
	const [mentionContext, setMentionContext] = useState(null);
	const [selectedMentionIndex, setSelectedMentionIndex] = useState(0);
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
			Link.configure({
				HTMLAttributes: {
					class: 'text-purple-700',
				},
				openOnClick: false,
			}),
		],
		content: nl2br(value),
		onUpdate({ editor }) {
			updateFn(editor.getHTML());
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
				'class': 'prose sm:max-w-none p-4 bg-white focus:outline-none rounded-bl-md rounded-br-md',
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
		<div className="relative rounded-md border border-gray-300 ring-1 ring-transparent focus-within:ring-purple-500 focus-within:border-purple-500">
			<RichTextMenu editor={editor} />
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
								index === selectedMentionIndex ? 'bg-purple-50 text-purple-900' : 'text-gray-700 hover:bg-gray-50'
							}`}
							key={singer.id}
							onClick={() => selectMention(singer)}
							onMouseDown={event => event.preventDefault()}
							role="option"
							type="button"
						>
							{singer.avatar_url ? (
								<img alt={singer.name} className="h-7 w-7 rounded-full object-cover" src={singer.avatar_url} />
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

			<div className={`text-xs py-0.5 px-2 ${charsUsed >= max ? 'text-red-500' : 'text-gray-500'}`}>
				{charsUsed} / {max} (Includes HTML)
			</div>
		</div>
	);
};

export default RichTextInput;
