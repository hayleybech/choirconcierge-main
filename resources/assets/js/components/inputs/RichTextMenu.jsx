import React, {useEffect, useRef, useState} from 'react';
import ButtonV2 from './ButtonV2';
import Icon from '../Icon';
import Tooltip from '../Tooltip';
import {Popover} from '@headlessui/react';
import TextInput from './TextInput';
import {useMediaQuery} from "react-responsive";
 
const RichTextMenu = ({editor, compact = false}) => {
    if (!editor) {
        return null;
    }

    return (
        <div className={`flex bg-gray-50 rounded-tl-sm rounded-tr-sm ${compact ? 'gap-x-2 p-1' : 'gap-x-3 p-2'}`}>
            <PopoverOnMobile label={<Icon icon="heading"/>}>
                <MenuButton
                    title="Heading Level 1"
                    onClick={() =>
                        editor
                            .chain()
                            .focus()
                            .toggleHeading({level: 1})
                            .run()
                    }
                    isActive={editor.isActive('heading', {level: 1})}
                >
                    <Icon icon="h1" type="regular"/>
                </MenuButton>

                <MenuButton
                    title="Heading Level 2"
                    onClick={() =>
                        editor
                            .chain()
                            .focus()
                            .toggleHeading({level: 2})
                            .run()
                    }
                    isActive={editor.isActive('heading', {level: 2})}
                >
                    <Icon icon="h2" type="regular"/>
                </MenuButton>

                <MenuButton
                    title="Heading Level 3"
                    onClick={() =>
                        editor
                            .chain()
                            .focus()
                            .toggleHeading({level: 3})
                            .run()
                    }
                    isActive={editor.isActive('heading', {level: 3})}
                >
                    <Icon icon="h3" type="regular"/>
                </MenuButton>
            </PopoverOnMobile>
            <PopoverOnMobile label={<Icon icon="text" />}>
                <MenuButton
                    title="Bold"
                    onClick={() =>
                        editor
                            .chain()
                            .focus()
                            .toggleBold()
                            .run()
                    }
                    isActive={editor.isActive('bold')}
                >
                    <Icon icon="bold" type="regular"/>
                </MenuButton>

                <MenuButton
                    title="Italic"
                    onClick={() =>
                        editor
                            .chain()
                            .focus()
                            .toggleItalic()
                            .run()
                    }
                    isActive={editor.isActive('italic')}
                >
                    <Icon icon="italic" type="regular"/>
                </MenuButton>

                <MenuButton
                    title="Underline"
                    onClick={() =>
                        editor
                            .chain()
                            .focus()
                            .toggleUnderline()
                            .run()
                    }
                    isActive={editor.isActive('underline')}
                >
                    <Icon icon="underline" type="regular"/>
                </MenuButton>

                <MenuButton
                    title="Strikethrough"
                    onClick={() =>
                        editor
                            .chain()
                            .focus()
                            .toggleStrike()
                            .run()
                    }
                    isActive={editor.isActive('strike')}
                >
                    <Icon icon="strikethrough" type="regular"/>
                </MenuButton>
                <MenuButton
                    title="Bullet List"
                    onClick={() =>
                        editor
                            .chain()
                            .focus()
                            .toggleBulletList()
                            .run()
                    }
                    isActive={editor.isActive('bulletList')}
                >
                    <Icon icon="list-ul" type="regular"/>
                </MenuButton>

                <MenuButton
                    title="Ordered List"
                    onClick={() =>
                        editor
                            .chain()
                            .focus()
                            .toggleOrderedList()
                            .run()
                    }
                    isActive={editor.isActive('orderedList')}
                >
                    <Icon icon="list-ol" type="regular"/>
                </MenuButton>
            </PopoverOnMobile>
            <div>
                <MenuButton
                    title="Clear Formatting"
                    onClick={() =>
                        editor
                            .chain()
                            .focus()
                            .unsetAllMarks()
                            .clearNodes()
                            .run()
                    }
                >
                    <Icon icon="remove-format" type="regular"/>
                </MenuButton>
            </div>
            <div>
                <LinkPopover
                    onSave={href => editor.commands.setLink({href})}
                    onRemove={() => editor.commands.unsetLink()}
                    initialUrl={editor.getAttributes('link').href}
                    key={editor.getAttributes('link').href}
                />
            </div>
            <div>
                <MarkdownImagePopover
                    onSave={(src, alt) =>
                        editor.chain().focus().insertContent({type: 'markdownImage', attrs: {src, alt}}).run()
                    }
                />
            </div>
            <div>
                <MenuButton
                    title="Horizontal Rule"
                    onClick={() =>
                        editor
                            .chain()
                            .focus()
                            .setHorizontalRule()
                            .run()
                    }
                >
                    <Icon icon="horizontal-rule" type="regular"/>
                </MenuButton>
            </div>
            <div>
                <MenuButton
                    title="Undo"
                    onClick={() =>
                        editor
                            .chain()
                            .focus()
                            .undo()
                            .run()
                    }
                >
                    <Icon icon="undo" type="regular"/>
                </MenuButton>
                <MenuButton
                    title="Redo"
                    onClick={() =>
                        editor
                            .chain()
                            .focus()
                            .redo()
                            .run()
                    }
                >
                    <Icon icon="redo" type="regular"/>
                </MenuButton>
            </div>
        </div>
    );
};

export default RichTextMenu;

const MenuButton = React.forwardRef(({onClick, isActive, title, children, ...props}, ref) => (
	<Tooltip content={title}>
		<ButtonV2
			intent="secondary"
			weight="clear"
			onClick={onClick}
			type="button"
			size="md"
			className={isActive ? 'text-purple-500' : ''}
			{...props}
			ref={ref}
		>
			{children}
		</ButtonV2>
	</Tooltip>
));

const LinkPopover = props => {
    const [url, setUrl] = useState(props.initialUrl ?? '');

    const buttonRef = useRef(null);

    useEffect(() => {
        const handleKeyDown = event => {
            // Listen for Ctrl + K
            if (event.ctrlKey && event.key === 'k') {
                event.preventDefault(); // Prevent default browser behavior (e.g., opening search)

                buttonRef.current.click();
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => {
            window.removeEventListener('keydown', handleKeyDown);
        };
    }, []);

    return (
        <Popover className="relative">
            <Popover.Button
                as={ButtonV2}
                intent="secondary"
                weight="clear"
                size="md"
                title="Link"
                ref={buttonRef}
            >
                <Icon icon="link" type="regular"/>
            </Popover.Button>
            <Popover.Panel as={PopoverPanel} className="w-52">
                <TextInput
                    name="url"
                    placeholder="https://www.google.com"
                    className="p-1.5"
                    wrapperClasses="mt-0"
                    value={url}
                    updateFn={value => setUrl(value)}
                />
                <ButtonV2 intent="primary" weight="solid" size="sm" type="button" onClick={() => props.onSave(url)}>
                    <Icon icon="check"/>
                </ButtonV2>
                <ButtonV2 intent="secondary" weight="outline" size="sm" type="button" onClick={() => props.onRemove()}>
                    <Icon icon="trash"/>
                </ButtonV2>
            </Popover.Panel>
        </Popover>
    );
};

const MarkdownImagePopover = props => {
    const [url, setUrl] = useState('');
    const [description, setDescription] = useState('');
    const imageUrl = url.trim();
    const imageDescription = description.replace(/[\r\n]+/g, ' ');

    return (
        <Popover className="relative">
            <Popover.Button
                as={ButtonV2}
                intent="secondary"
                weight="clear"
                size="sm"
                title="Insert markdown image"
                aria-label="Insert markdown image"
            >
                <Icon icon="image" type="regular"/>
            </Popover.Button>
            <Popover.Panel as={PopoverPanel} className="w-72 flex-col">
                <TextInput
                    name="markdown-image-url"
                    type="url"
                    aria-label="Image URL"
                    placeholder="https://example.com/image.jpg"
                    value={url}
                    updateFn={value => setUrl(value)}
                    required
                />
                <TextInput
                    name="markdown-image-description"
                    aria-label="Image description"
                    placeholder="Image description"
                    value={description}
                    updateFn={value => setDescription(value)}
                />
                <ButtonV2
                    intent="primary"
                    weight="solid"
                    size="sm"
                    type="button"
                    disabled={!isValidImageUrl(imageUrl)}
                    onClick={() => props.onSave(imageUrl, imageDescription)}
                >
                    Insert image
                </ButtonV2>
            </Popover.Panel>
        </Popover>
    );
};

const isValidImageUrl = url => {
    try {
        const parsedUrl = new URL(url);
        return ['http:', 'https:'].includes(parsedUrl.protocol) && parsedUrl.hostname !== '';
    } catch {
        return false;
    }
};

const PopoverPanel = React.forwardRef((props, ref) => (
    <div
        className={`bg-white p-1 absolute z-10 rounded shadow-2xl border border-gray-300 top-[calc(100%+8px)] flex gap-1 ${props.className}`}
        ref={ref}
    >
        {props.children}
    </div>
));

const PopoverOnMobile = (props) => {
    const isMobile = useMediaQuery({query: '(max-width: 1023px)'});

    return (
        <div>
            {isMobile ? (
                <Popover className="relative">
                    <Popover.Button as={MenuButton}>
                        {props.label}
                    </Popover.Button>

                    <Popover.Panel as={PopoverPanel}>
                        {props.children}
                    </Popover.Panel>
                </Popover>
            ) : props.children}
        </div>
    )
}
