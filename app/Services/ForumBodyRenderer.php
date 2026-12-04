<?php

namespace App\Services;

use DOMDocument;
use DOMElement;
use DOMNode;
use DOMText;
use Illuminate\Support\Str;

class ForumBodyRenderer
{
    private const string TIPTAP_HTML_PATTERN = '/^\s*<(?:p|h[1-6]|ul|ol|blockquote|pre|hr)\b/i';

    private const string MARKDOWN_IMAGE_PATTERN = '/!\[((?:\\\\.|[^\]])*)\]\((https?:\/\/[^)\s]+)\)/i';

    private const array ALLOWED_ELEMENTS = [
        'p',
        'h1',
        'h2',
        'h3',
        'h4',
        'h5',
        'h6',
        'blockquote',
        'ul',
        'ol',
        'li',
        'pre',
        'code',
        'strong',
        'b',
        'em',
        'i',
        'u',
        's',
        'del',
        'br',
        'hr',
    ];

    private const array BLOCKED_ELEMENTS = [
        'embed',
        'iframe',
        'math',
        'noscript',
        'object',
        'script',
        'style',
        'svg',
        'template',
    ];

    public static function render(string $body): string
    {
        if (! preg_match(self::TIPTAP_HTML_PATTERN, $body)) {
            return Str::markdown($body, [
                'html_input' => 'strip',
                'allow_unsafe_links' => false,
                'max_nesting_level' => 100,
                'max_delimiters_per_line' => 500,
            ]);
        }

        return self::renderTiptapHtml($body);
    }

    private static function renderTiptapHtml(string $html): string
    {
        $document = new DOMDocument('1.0', 'UTF-8');
        $previousLibxmlErrorSetting = libxml_use_internal_errors(true);

        try {
            $loaded = $document->loadHTML(
                '<!doctype html><html lang="en"><head><meta charset="UTF-8"></head><body>' . $html . '</body></html>',
                LIBXML_NONET | LIBXML_HTML_NODEFDTD,
            );

            if (! $loaded) {
                return '';
            }

            $bodyElement = $document->getElementsByTagName('body')->item(0);

            return $bodyElement instanceof DOMNode ? self::renderChildren($bodyElement) : '';
        } finally {
            libxml_clear_errors();
            libxml_use_internal_errors($previousLibxmlErrorSetting);
        }
    }

    private static function renderChildren(DOMNode $node, bool $renderMarkdownImages = true): string
    {
        $html = '';

        foreach ($node->childNodes as $childNode) {
            $html .= self::renderNode($childNode, $renderMarkdownImages);
        }

        return $html;
    }

    private static function renderNode(DOMNode $node, bool $renderMarkdownImages = true): string
    {
        if ($node instanceof DOMText) {
            return self::renderText($node->nodeValue ?? '', $renderMarkdownImages);
        }

        if (! $node instanceof DOMElement) {
            return '';
        }

        $tag = strtolower($node->tagName);

        if (in_array($tag, self::BLOCKED_ELEMENTS, true)) {
            return '';
        }

        $content = self::renderChildren(
            $node,
            $renderMarkdownImages && ! in_array($tag, ['code', 'pre'], true),
        );

        if ($tag === 'span') {
            return self::renderMention($node, $content);
        }

        if ($tag === 'a') {
            return self::renderLink($node, $content);
        }

        if (! in_array($tag, self::ALLOWED_ELEMENTS, true)) {
            return $content;
        }

        if (in_array($tag, ['br', 'hr'], true)) {
            return '<' . $tag . '>';
        }

        return '<' . $tag . '>' . $content . '</' . $tag . '>';
    }

    private static function renderMention(DOMElement $element, string $content): string
    {
        $id = $element->getAttribute('data-mention-id');
        $name = $element->getAttribute('data-mention-name');

        if (! ctype_digit($id) || (int) $id < 1 || $name === '') {
            return $content;
        }

        return '<span class="singer-mention" data-mention-id="' . self::escapeAttribute($id)
            . '" data-mention-name="' . self::escapeAttribute($name) . '">' . $content . '</span>';
    }

    private static function renderText(string $text, bool $renderMarkdownImages): string
    {
        if (! $renderMarkdownImages || preg_match_all(self::MARKDOWN_IMAGE_PATTERN, $text, $matches, PREG_OFFSET_CAPTURE) === 0) {
            return htmlspecialchars($text, ENT_NOQUOTES | ENT_SUBSTITUTE, 'UTF-8');
        }

        $html = '';
        $offset = 0;

        foreach ($matches[0] as $index => [$imageMarkdown, $imageOffset]) {
            $html .= htmlspecialchars(substr($text, $offset, $imageOffset - $offset), ENT_NOQUOTES | ENT_SUBSTITUTE, 'UTF-8');

            $alt = preg_replace('/\\\\([\\\\\]])/', '$1', $matches[1][$index][0]) ?? $matches[1][$index][0];
            $url = $matches[2][$index][0];

            if (self::isSafeImageUrl($url)) {
                $html .= '<img src="' . self::escapeAttribute($url)
                    . '" alt="' . self::escapeAttribute($alt)
                    . '" loading="lazy" decoding="async" referrerpolicy="no-referrer">';
            } else {
                $html .= htmlspecialchars($imageMarkdown, ENT_NOQUOTES | ENT_SUBSTITUTE, 'UTF-8');
            }

            $offset = $imageOffset + strlen($imageMarkdown);
        }

        return $html . htmlspecialchars(substr($text, $offset), ENT_NOQUOTES | ENT_SUBSTITUTE, 'UTF-8');
    }

    private static function renderLink(DOMElement $element, string $content): string
    {
        $href = trim($element->getAttribute('href'));

        if ($href === '') {
            return $content;
        }

        $normalizedHref = preg_replace('/[\x00-\x20\x7f]+/u', '', $href) ?? $href;
        $scheme = parse_url($normalizedHref, PHP_URL_SCHEME);

        if ($scheme !== null && (! is_string($scheme) || ! in_array(strtolower($scheme), ['http', 'https', 'mailto'], true))) {
            return $content;
        }

        return '<a href="' . self::escapeAttribute($href)
            . '" class="text-purple-700" target="_blank" rel="noopener noreferrer">' . $content . '</a>';
    }

    private static function isSafeImageUrl(string $url): bool
    {
        $parts = parse_url($url);

        if (! is_array($parts)
            || ! is_string($parts['scheme'] ?? null)
            || ! is_string($parts['host'] ?? null)
            || $parts['host'] === ''
            || ! in_array(strtolower($parts['scheme']), ['http', 'https'], true)) {
            return false;
        }

        return true;
    }

    private static function escapeAttribute(string $value): string
    {
        return htmlspecialchars($value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    }
}
