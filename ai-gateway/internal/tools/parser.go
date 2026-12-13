package tools

import (
	"archive/zip"
	"bytes"
	"encoding/xml"
	"errors"
	"fmt"
	"io"
	"path/filepath"
	"strings"

	"github.com/ledongthuc/pdf"
)

const maxResumeBytes = 10 << 20 // 10 MB

// ExtractText extracts plain text from .txt, .docx, or .pdf streams.
func ExtractText(filename string, r io.Reader) (string, error) {
	// Cap read size to protect memory from oversized uploads.
	data, err := io.ReadAll(io.LimitReader(r, maxResumeBytes+1))
	if err != nil {
		return "", fmt.Errorf("read resume bytes: %w", err)
	}
	if len(data) > maxResumeBytes {
		return "", fmt.Errorf("resume exceeds %d bytes limit", maxResumeBytes)
	}

	ext := strings.ToLower(filepath.Ext(filename))
	switch ext {
	case ".txt":
		return strings.TrimSpace(string(data)), nil
	case ".docx":
		return extractDOCX(data)
	case ".pdf":
		return extractPDF(data)
	default:
		return "", fmt.Errorf("unsupported resume file extension %q (supported: .pdf, .docx, .txt)", ext)
	}
}

func extractPDF(data []byte) (string, error) {
	reader, err := pdf.NewReader(bytes.NewReader(data), int64(len(data)))
	if err != nil {
		return "", fmt.Errorf("open pdf: %w", err)
	}

	plain, err := reader.GetPlainText()
	if err != nil {
		return "", fmt.Errorf("extract pdf text: %w", err)
	}

	textBytes, err := io.ReadAll(plain)
	if err != nil {
		return "", fmt.Errorf("read pdf text: %w", err)
	}

	text := strings.TrimSpace(string(textBytes))
	if text == "" {
		return "", errors.New("pdf contained no extractable text (scanned PDFs are not supported)")
	}
	return text, nil
}

func extractDOCX(data []byte) (string, error) {
	zr, err := zip.NewReader(bytes.NewReader(data), int64(len(data)))
	if err != nil {
		return "", fmt.Errorf("open docx zip: %w", err)
	}

	var docFile *zip.File
	for _, f := range zr.File {
		if f.Name == "word/document.xml" {
			docFile = f
			break
		}
	}
	if docFile == nil {
		return "", errors.New("docx missing word/document.xml")
	}

	rc, err := docFile.Open()
	if err != nil {
		return "", fmt.Errorf("open word/document.xml: %w", err)
	}
	defer rc.Close()

	decoder := xml.NewDecoder(rc)
	var out strings.Builder

	for {
		tok, err := decoder.Token()
		if err == io.EOF {
			break
		}
		if err != nil {
			return "", fmt.Errorf("parse docx xml: %w", err)
		}

		switch t := tok.(type) {
		case xml.CharData:
			out.Write(t)
		case xml.EndElement:
			// Add newline after paragraphs (<w:p>) so lines don't run together.
			if t.Name.Local == "p" {
				out.WriteByte('\n')
			}
		}
	}

	text := strings.TrimSpace(out.String())
	if text == "" {
		return "", errors.New("docx contained no extractable text")
	}
	return text, nil
}
