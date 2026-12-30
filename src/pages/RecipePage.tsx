import { useEffect, useState, type ChangeEvent } from "react";
import { useNavigate, useParams } from "react-router-dom";
import type { RecipeViewDto } from "../data/recipe";
import { useUser } from "../contexts/userContext";
import { useColorScheme } from "../service/useColorScheme";
import { getRecipesForHousehold } from "../service/householdApi";
import { Menubar } from "../components/menubar/Menubar";
import { BASE_URL } from "../service/api";
import { FaArrowLeft } from "react-icons/fa6";

const recipeImagePath = (id: string) => `/recipeImages/${id}`;

async function getRecipeImage(id: string): Promise<Blob | null> {
    const url = recipeImagePath(id);
    const res = await fetch(BASE_URL + url, {
        method: "GET",
        credentials: "include",
    });

    if (res.status === 404) return null; // no image yet

    if (!res.ok) {
        throw new Error(`GET ${url} failed: ${res.status} ${res.statusText}`);
    }

    return res.blob();
}

async function uploadRecipeImage(id: string, file: File): Promise<void> {
    const url = recipeImagePath(id);
    const body = new FormData();
    body.append("file", file); // matches @RequestPart("file")

    const res = await fetch(BASE_URL + url, {
        method: "PUT",
        credentials: "include",
        body, // no Content-Type header, the browser adds it with the boundary
    });

    if (!res.ok) {
        throw new Error(`PUT ${url} failed: ${res.status} ${res.statusText}`);
    }
}

export const RecipePage = () => {
    const user = useUser();
    const { colorScheme } = useColorScheme();
    const navigate = useNavigate();

    const { id } = useParams<{ id: string }>();

    const [loading, setLoading] = useState(true);
    const [recipes, setRecipes] = useState<RecipeViewDto[]>([]);
    const [image, setImage] = useState<Blob | null>(null);
    const [imageUrl, setImageUrl] = useState<string | null>(null);
    const [uploading, setUploading] = useState(false);

    const recipe = recipes.find((r) => r.id === id);

    useEffect(() => {
        const fetchRecipes = async () => {
            try {
                setRecipes(await getRecipesForHousehold(user.householdId!));
            } catch (err) {
                console.error(err);
            } finally {
                setLoading(false);
            }
        };
        fetchRecipes();
    }, [user.householdId]);

    useEffect(() => {
        if (!id) return;
        let cancelled = false;
        setImage(null);

        getRecipeImage(id)
            .then((blob: Blob | null) => {
                if (!cancelled) setImage(blob);
            })
            .catch(console.error);

        return () => {
            cancelled = true;
        };
    }, [id]);

    useEffect(() => {
        if (!image) {
            setImageUrl(null);
            return;
        }
        const url = URL.createObjectURL(image);
        setImageUrl(url);
        return () => URL.revokeObjectURL(url);
    }, [image]);

    const handleImageChange = async (e: ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        e.target.value = ""; // allows picking the same file again
        if (!file || !id) return;

        setUploading(true);
        try {
            await uploadRecipeImage(id, file);
            setImage(file);
        } catch (err) {
            console.error(err);
        } finally {
            setUploading(false);
        }
    };

    const recipeLoadingSkeleton = () =>
        [64, 13].map((height, idx) => (
            <div
                key={idx}
                style={{ height: `${height * 0.25}rem` }}
                className={`w-full shrink-0 bg-${colorScheme}-700 animate-pulse rounded-md border-2 border-dotted border-${colorScheme}-600`}
            />
        ));

    const recipeFoundContent = (recipe: RecipeViewDto) => <>
        <label
            className={`flex items-center justify-center w-full aspect-[4/3] shrink-0 overflow-hidden rounded-md border-2 border-dotted border-${colorScheme}-600 cursor-pointer`}
        >
            {imageUrl ? (
                <img src={imageUrl} alt={recipe.name} className="w-full h-full object-cover" />
            ) : (
                <span className="text-neutral-300">Click to add an image</span>
            )}
            <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                aria-label="Upload recipe image"
                onChange={handleImageChange}
                disabled={uploading}
                className="sr-only"
            />
        </label>
        <div className="flex flex-wrap gap-2 w-full text-neutral-300">
            {recipe.tags.length > 0 ? recipe.tags.map((tag) => (
                <span
                    key={tag}
                    className={`px-2 rounded-md border-2 border-dotted border-${colorScheme}-600 text-neutral-300`}
                >
                    {tag}
                </span>
            )) : "No tags"}
        </div>
    </>

    return (
        <div className="flex flex-col items-center h-screen bg-neutral-900 overflow-hidden">
            <div className="w-full">
                <Menubar showMenuButtons={true} colorScheme={colorScheme} />
            </div>

            <div className="flex flex-col items-center p-4 w-full max-w-md space-y-6 overflow-y-auto mb-4">
                <div className="grid grid-cols-[2rem_1fr_2rem] items-center w-full shrink-0">
                    <button
                        type="button"
                        onClick={() => navigate(-1)}
                        aria-label="Go back"
                        className={`flex items-center justify-center w-8 h-8 rounded-md text-neutral-300 cursor-pointer hover:bg-${colorScheme}-600 transition-all duration-200`}
                    >
                        <FaArrowLeft />
                    </button>

                    <h1 className="text-2xl font-bold text-neutral-300 text-center">
                        {loading ? (
                            <span className={`inline-block align-middle w-48 h-7 rounded-md border-2 border-dotted border-${colorScheme}-600 bg-${colorScheme}-700 animate-pulse`} />
                        ) : (
                            recipe?.name ?? "Recipe not found"
                        )}
                    </h1>
                </div>
                {
                    loading ? recipeLoadingSkeleton() : recipe && recipeFoundContent(recipe)
                }
            </div>
        </div>
    );
};
