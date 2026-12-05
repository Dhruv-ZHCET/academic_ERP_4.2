package com.academic.erp.storage;

import com.academic.erp.exception.BadRequestException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import javax.imageio.ImageIO;
import javax.imageio.ImageReader;
import javax.imageio.stream.ImageInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.file.*;
import java.util.Iterator;
import java.util.Locale;
import java.util.UUID;

@Service
public class PhotoStorageService {
    private static final long MAX_BYTES = 5L * 1024 * 1024;
    private static final long MAX_PIXELS = 20_000_000L;
    private final Path root;

    public PhotoStorageService(@Value("${app.storage.location:./uploads}") String location) {
        this.root = Paths.get(location).toAbsolutePath().normalize();
        try {
            Files.createDirectories(root);
        } catch (IOException ex) {
            throw new IllegalStateException("Could not initialize photograph storage", ex);
        }
    }

    public String store(MultipartFile file) {
        if (file == null || file.isEmpty()) throw new BadRequestException("A photograph is required");
        if (file.getSize() > MAX_BYTES) throw new BadRequestException("Photograph must be 5 MB or smaller");

        String contentType = file.getContentType() == null ? "" : file.getContentType().toLowerCase(Locale.ROOT);
        String extension;
        if ("image/jpeg".equals(contentType)) extension = ".jpg";
        else if ("image/png".equals(contentType)) extension = ".png";
        else throw new BadRequestException("Only JPEG and PNG photographs are supported");

        validateFileSignature(file, extension);
        validateImage(file);

        String filename = UUID.randomUUID() + extension;
        Path target = root.resolve(filename).normalize();
        if (!target.startsWith(root)) throw new BadRequestException("Invalid photograph filename");
        try (InputStream input = file.getInputStream()) {
            Files.copy(input, target, StandardCopyOption.REPLACE_EXISTING);
            return "/uploads/" + filename;
        } catch (IOException ex) {
            throw new BadRequestException("Could not store the uploaded photograph");
        }
    }

    private void validateFileSignature(MultipartFile file, String extension) {
        try (InputStream input = file.getInputStream()) {
            byte[] header = input.readNBytes(8);
            boolean jpeg = header.length >= 3 && (header[0] & 0xff) == 0xff
                    && (header[1] & 0xff) == 0xd8 && (header[2] & 0xff) == 0xff;
            boolean png = header.length == 8 && (header[0] & 0xff) == 0x89
                    && header[1] == 0x50 && header[2] == 0x4e && header[3] == 0x47
                    && header[4] == 0x0d && header[5] == 0x0a && header[6] == 0x1a && header[7] == 0x0a;
            if ((extension.equals(".jpg") && !jpeg) || (extension.equals(".png") && !png)) {
                throw new BadRequestException("Photograph content does not match its file type");
            }
        } catch (IOException ex) {
            throw new BadRequestException("Could not read the uploaded photograph");
        }
    }

    private void validateImage(MultipartFile file) {
        try (InputStream input = file.getInputStream();
             ImageInputStream imageInput = ImageIO.createImageInputStream(input)) {
            if (imageInput == null) throw new BadRequestException("The uploaded file is not a valid image");
            Iterator<ImageReader> readers = ImageIO.getImageReaders(imageInput);
            if (!readers.hasNext()) throw new BadRequestException("The uploaded file is not a valid JPEG or PNG image");
            ImageReader reader = readers.next();
            try {
                reader.setInput(imageInput, true, true);
                int width = reader.getWidth(0);
                int height = reader.getHeight(0);
                long pixels = (long) width * height;
                if (width < 1 || height < 1 || pixels > MAX_PIXELS) {
                    throw new BadRequestException("Photograph dimensions are invalid or too large");
                }
                if (reader.read(0) == null) throw new BadRequestException("The uploaded file is not a valid image");
            } finally {
                reader.dispose();
            }
        } catch (BadRequestException ex) {
            throw ex;
        } catch (IOException ex) {
            throw new BadRequestException("Could not decode the uploaded photograph");
        }
    }

    public void delete(String publicPath) {
        if (publicPath == null || !publicPath.startsWith("/uploads/")) return;
        String filename = publicPath.substring("/uploads/".length());
        if (filename.isBlank() || filename.contains("/") || filename.contains("\\")) return;
        Path target = root.resolve(filename).normalize();
        if (!target.startsWith(root)) return;
        try {
            Files.deleteIfExists(target);
        } catch (IOException ignored) {
            // A stale file is preferable to failing an already-committed employee update.
        }
    }
}
